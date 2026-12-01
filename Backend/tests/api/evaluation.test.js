import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import pino from 'pino';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { loadEnv } from '../../src/config/env.js';
import { DatabaseManager } from '../../src/config/database.js';
import { createTestApp } from '../setup/testApp.js';
import { createUserModel } from '../../src/models/User.js';
import { createInterviewSessionModel } from '../../src/models/InterviewSession.js';
import { createInterviewQuestionModel } from '../../src/models/InterviewQuestion.js';
import { createInterviewAnswerModel } from '../../src/models/InterviewAnswer.js';
import { createInterviewEvaluationModel } from '../../src/models/InterviewEvaluation.js';
import { TokenService } from '../../src/integrations/auth/tokenService.js';

let mongo, database, app, env, User, Session, Question, Answer, Evaluation, tokenService, user, otherUser, token, otherToken;

const aiService = {
  generateQuestions: vi.fn(), generateFollowUp: vi.fn(), generateText: vi.fn(),
  evaluateAnswer: vi.fn(async () => ({ technicalAccuracy: 85, relevance: 80, communication: 90, problemSolving: 75, completeness: 88, clarity: 92, feedback: 'Clear and relevant', strengths: ['Strong explanation'], weaknesses: ['Add trade-offs'], improvements: ['Discuss complexity'], modelSampleAnswer: 'A structured answer', recommendedTopics: ['Caching'], provider: 'mock-local', model: 'mock-model', promptVersion: 'evaluation-v1' })),
  status: vi.fn(async () => ({ providers: [] }))
};

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  env = loadEnv({ NODE_ENV: 'test', APP_MODE: 'offline', LOCAL_MONGODB_URI: mongo.getUri(), CORS_ORIGINS: 'http://localhost:3000', LOG_LEVEL: 'error', SWAGGER_ENABLED: 'false', JWT_SECRET: 'test-access-secret-at-least-32-characters-long',   JWT_REFRESH_SECRET: 'test-refresh-secret-at-least-32-characters-long', LOCAL_JWT_SECRET: 'test-local-secret-at-least-32-characters-long', LOCAL_JWT_REFRESH_SECRET: 'test-local-refresh-secret-at-least-32-characters-long', JWT_ISSUER: 'mockmate-test', JWT_AUDIENCE: 'mockmate-test-api', BCRYPT_COST: '4' }).data;
  const logger = pino({ level: 'silent' });
  database = new DatabaseManager(env, logger);
  await database.connect('local', mongo.getUri(), { maxAttempts: 2, baseDelayMs: 10 });
  const connection = database.get('local');
  User = createUserModel(connection);
  Session = createInterviewSessionModel(connection);
  Question = createInterviewQuestionModel(connection);
  Answer = createInterviewAnswerModel(connection);
  Evaluation = createInterviewEvaluationModel(connection);
  await Promise.all([Session.init(), Question.init(), Answer.init(), Evaluation.init()]);
  tokenService = new TokenService(env);
  app = createTestApp({ env, logger, database, aiService });
});

beforeEach(async () => {
  await Promise.all([User.deleteMany({}), Session.deleteMany({}), Question.deleteMany({}), Answer.deleteMany({}), Evaluation.deleteMany({})]);
  user = await User.create({ name: 'Eval User', email: 'eval@example.com', passwordHash: 'not-used', isEmailVerified: true });
  otherUser = await User.create({ name: 'Other Eval', email: 'other-eval@example.com', passwordHash: 'not-used', isEmailVerified: true });
  token = await tokenService.signAccess(user);
  otherToken = await tokenService.signAccess(otherUser);
  aiService.evaluateAnswer.mockClear();
});

afterAll(async () => { await database?.disconnect(); await mongo?.stop(); });

async function fixtures(status = 'completed') {
  const session = await Session.create({ userId: user._id, experienceLevel: 'Intermediate', difficulty: 'medium', categories: ['Backend'], durationMinutes: 30, questionCount: 1, status, operationId: 'eval-operation-001', completedAt: status === 'completed' ? new Date() : null, totalQuestions: 1 });
  const question = await Question.create({ sessionId: session._id, order: 0, text: 'How should a MongoDB index be used?', category: 'Backend', difficulty: 'medium', type: 'main', expectedKeywords: ['mongodb', 'index', 'query'], generatedBy: { provider: 'mock', model: 'mock', promptVersion: 'v1' } });
  const answer = await Answer.create({ sessionId: session._id, questionId: question._id, userId: user._id, answerText: 'Use a MongoDB index for frequent query fields and explain the trade-offs.', timeTakenSeconds: 120, operationId: 'answer-operation-001' });
  return { session, question, answer };
}

describe('Phase 8 answer evaluation', () => {
  it('evaluates a completed answer with labeled AI estimates and deterministic components', async () => {
    const { session, question } = await fixtures();
    const response = await request(app).post(`/api/v1/interviews/${session._id}/questions/${question._id}/evaluate`).set('Authorization', `Bearer ${token}`).send({}).expect(200);
    expect(response.body.data.evaluation.scoreType).toBe('ai_estimate');
    expect(response.body.data.evaluation.disclaimer).toContain('not objectively verified');
    expect(response.body.data.evaluation.criterionSources.keywordRelevance).toBe('rule_based');
    expect(response.body.data.evaluation.deterministicComponents.keywordCoverage).toBeGreaterThanOrEqual(0);
  });

  it('is duplicate-idempotent and returns 404 for foreign interview', async () => {
    const { session, question } = await fixtures();
    await request(app).post(`/api/v1/interviews/${session._id}/questions/${question._id}/evaluate`).set('Authorization', `Bearer ${token}`).send({}).expect(200);
    const duplicate = await request(app).post(`/api/v1/interviews/${session._id}/questions/${question._id}/evaluate`).set('Authorization', `Bearer ${token}`).send({}).expect(200);
    expect(duplicate.body.data.duplicate).toBe(true);
    await request(app).post(`/api/v1/interviews/${session._id}/questions/${question._id}/evaluate`).set('Authorization', `Bearer ${otherToken}`).send({}).expect(404);
  });

  it('rejects evaluation for non-completed interview and exposes rubric', async () => {
    const { session, question } = await fixtures('in_progress');
    await request(app).post(`/api/v1/interviews/${session._id}/questions/${question._id}/evaluate`).set('Authorization', `Bearer ${token}`).send({}).expect(409);
    const rubric = await request(app).get('/api/v1/evaluation/rubric').set('Authorization', `Bearer ${token}`).expect(200);
    expect(Object.values(rubric.body.data.weights).reduce((sum, value) => sum + value, 0)).toBe(100);
  });

  it('runs batch evaluation asynchronously and exposes status transitions', async () => {
    const { session } = await fixtures();
    const started = await request(app).post(`/api/v1/interviews/${session._id}/evaluate`).set('Authorization', `Bearer ${token}`).send({}).expect(202);
    expect(started.body.data.status).toBe('running');
    for (let index = 0; index < 20; index += 1) {
      await new Promise((resolve) => setTimeout(resolve, 10));
      const status = await request(app).get(`/api/v1/interviews/${session._id}/evaluation/status`).set('Authorization', `Bearer ${token}`).expect(200);
      if (status.body.data.status === 'completed') break;
    }
    const status = await request(app).get(`/api/v1/interviews/${session._id}/evaluation/status`).set('Authorization', `Bearer ${token}`).expect(200);
    expect(status.body.data.status).toBe('completed');
    const overall = await request(app).get(`/api/v1/interviews/${session._id}/evaluation`).set('Authorization', `Bearer ${token}`).expect(200);
    expect(overall.body.data.overall).toBeGreaterThanOrEqual(0);
    expect(overall.body.data.disclaimer).toContain('AI-generated');
  });

  it('retains previous evaluations when re-evaluating', async () => {
    const { session, question } = await fixtures();
    await request(app).post(`/api/v1/interviews/${session._id}/questions/${question._id}/evaluate`).set('Authorization', `Bearer ${token}`).send({}).expect(200);
    await request(app).post(`/api/v1/interviews/${session._id}/re-evaluate`).set('Authorization', `Bearer ${token}`).send({ provider: 'local' }).expect(202);
    for (let index = 0; index < 20; index += 1) {
      await new Promise((resolve) => setTimeout(resolve, 10));
      const status = await request(app).get(`/api/v1/interviews/${session._id}/evaluation/status`).set('Authorization', `Bearer ${token}`);
      if (status.body.data.status === 'completed') break;
    }
    expect(await Evaluation.countDocuments({ sessionId: session._id })).toBeGreaterThanOrEqual(2);
  });
});
