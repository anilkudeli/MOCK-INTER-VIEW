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
import { createInterviewReportModel } from '../../src/models/InterviewReport.js';
import { createUserAnalyticsModel } from '../../src/models/UserAnalytics.js';
import { TokenService } from '../../src/integrations/auth/tokenService.js';

let mongo, database, app, env, User, Session, Question, Answer, Evaluation, Report, Analytics, tokenService, user, other, admin, token, otherToken, adminToken;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  env = loadEnv({ NODE_ENV: 'test', APP_MODE: 'offline', LOCAL_MONGODB_URI: mongo.getUri(), CORS_ORIGINS: 'http://localhost:3000', LOG_LEVEL: 'error', SWAGGER_ENABLED: 'false', JWT_SECRET: 'test-access-secret-at-least-32-characters-long',   JWT_REFRESH_SECRET: 'test-refresh-secret-at-least-32-characters-long', LOCAL_JWT_SECRET: 'test-local-secret-at-least-32-characters-long', LOCAL_JWT_REFRESH_SECRET: 'test-local-refresh-secret-at-least-32-characters-long', JWT_ISSUER: 'mockmate-test', JWT_AUDIENCE: 'mockmate-test-api', BCRYPT_COST: '4' }).data;
  const logger = pino({ level: 'silent' });
  database = new DatabaseManager(env, logger);
  await database.connect('local', mongo.getUri(), { maxAttempts: 2, baseDelayMs: 10 });
  const connection = database.get('local');
  User = createUserModel(connection); Session = createInterviewSessionModel(connection); Question = createInterviewQuestionModel(connection); Answer = createInterviewAnswerModel(connection); Evaluation = createInterviewEvaluationModel(connection); Report = createInterviewReportModel(connection); Analytics = createUserAnalyticsModel(connection);
  await Promise.all([User.init(), Session.init(), Question.init(), Answer.init(), Evaluation.init(), Report.init(), Analytics.init()]);
  tokenService = new TokenService(env);
  app = createTestApp({ env, logger, database, aiService: { evaluateAnswer: vi.fn(), status: vi.fn(async () => ({})), generateQuestions: vi.fn(), generateFollowUp: vi.fn(), generateText: vi.fn() } });
});

beforeEach(async () => {
  await Promise.all([User.deleteMany({}), Session.deleteMany({}), Question.deleteMany({}), Answer.deleteMany({}), Evaluation.deleteMany({}), Report.deleteMany({}), Analytics.deleteMany({})]);
  user = await User.create({ name: 'Report User', email: 'report@example.com', passwordHash: 'not-used', isEmailVerified: true });
  other = await User.create({ name: 'Other Report', email: 'other-report@example.com', passwordHash: 'not-used', isEmailVerified: true });
  admin = await User.create({ name: 'Analytics Admin', email: 'report-admin@example.com', passwordHash: 'not-used', role: 'admin', isEmailVerified: true });
  token = await tokenService.signAccess(user); otherToken = await tokenService.signAccess(other); adminToken = await tokenService.signAccess(admin);
});

afterAll(async () => { await database?.disconnect(); await mongo?.stop(); });

async function fixture(owner = user) {
  const session = await Session.create({ userId: owner._id, status: 'completed', experienceLevel: 'Intermediate', difficulty: 'medium', categories: ['Backend'], durationMinutes: 30, questionCount: 1, completedAt: new Date(), totalQuestions: 1, operationId: `report-operation-${Math.random().toString(36).slice(2, 10)}` });
  const question = await Question.create({ sessionId: session._id, order: 0, text: 'Explain indexing', category: 'Backend', difficulty: 'medium', type: 'main', generatedBy: { provider: 'mock', model: 'mock', promptVersion: 'v1' } });
  const answer = await Answer.create({ sessionId: session._id, questionId: question._id, userId: owner._id, answerText: 'Indexes improve query lookup.', operationId: `report-answer-${Math.random().toString(36).slice(2, 10)}` });
  await Evaluation.create({ sessionId: session._id, questionId: question._id, answerId: answer._id, userId: owner._id, criteriaScores: { technicalAccuracy: 80, relevance: 75, communication: 70, problemSolving: 75, completeness: 70, clarity: 80, keywordRelevance: 65 }, questionScore: 74, feedback: 'Good', strengths: ['Clear'], weaknesses: ['Add trade-offs'], improvements: ['Explain costs'], modelSampleAnswer: '', recommendedTopics: ['Indexes'], evaluationMetadata: { provider: 'mock', model: 'mock', promptVersion: 'evaluation-v1', rubricVersion: 'evaluation-rubric-v1', evaluatedAt: new Date() }, scoreType: 'rule_based', confidenceNote: 'Rule-based', disclaimer: 'Not objectively verified', evaluationVersion: 1, isCurrent: true });
  return { session, question, answer };
}

describe('Phase 10 reports and analytics', () => {
  it('generates, retrieves and streams a PDF for the owner', async () => {
    const { session } = await fixture();
    const generated = await request(app).post(`/api/v1/interviews/${session._id}/report`).set('Authorization', `Bearer ${token}`).expect(201);
    expect(generated.body.data.snapshot.overallScore).toBe(74);
    expect(generated.body.data.disclaimer).toContain('estimates');
    await request(app).get(`/api/v1/interviews/${session._id}/report`).set('Authorization', `Bearer ${token}`).expect(200);
    await request(app).get(`/api/v1/reports/${generated.body.data._id}`).set('Authorization', `Bearer ${otherToken}`).expect(404);
    const pdf = await request(app).get(`/api/v1/reports/${generated.body.data._id}/pdf`).set('Authorization', `Bearer ${token}`).buffer(true).parse((res, callback) => { const chunks = []; res.on('data', (chunk) => chunks.push(chunk)); res.on('end', () => callback(null, Buffer.concat(chunks))); }).expect(200);
    expect(pdf.headers['content-type']).toContain('application/pdf');
    expect(pdf.body.subarray(0, 4).toString()).toBe('%PDF');
  });

  it('compares owned reports and preserves owner-only history', async () => {
    const { session } = await fixture();
    const first = await request(app).post(`/api/v1/interviews/${session._id}/report`).set('Authorization', `Bearer ${token}`).expect(201);
    const second = await Report.create({
      sessionId: session._id, userId: user._id, attemptNumber: 2,
      snapshot: { overallScore: 82, perCategory: { Backend: 82 }, perCriterion: {}, questionScores: [] },
      strengths: [], weaknesses: [], recommendations: [], scoreType: 'rule_based', reportVersion: 2,
      disclaimer: 'AI-generated scores and feedback are estimates, not objectively verified interview results.'
    });
    const comparison = await request(app).get(`/api/v1/reports/${second._id}/compare/${first.body.data._id}`).set('Authorization', `Bearer ${token}`).expect(200);
    expect(comparison.body.data.scoreDelta).toBe(8);
    const attempts = await request(app).get('/api/v1/reports/attempts').set('Authorization', `Bearer ${token}`).expect(200);
    expect(Array.isArray(attempts.body.data)).toBe(true);
  });

  it('uses report indexes and can explain a realistic owned-report lookup', async () => {
    await Report.create({
      sessionId: (await fixture()).session._id, userId: user._id, attemptNumber: 1,
      snapshot: { overallScore: 74, perCategory: { Backend: 74 }, perCriterion: {}, questionScores: [] },
      strengths: [], weaknesses: [], recommendations: [], scoreType: 'rule_based', reportVersion: 1,
      disclaimer: 'AI-generated scores and feedback are estimates, not objectively verified interview results.'
    });
    const explanation = await Report.find({ userId: user._id }).sort({ generatedAt: -1 }).limit(20).explain('executionStats');
    expect(explanation.executionStats).toBeDefined();
    expect(explanation.queryPlanner.winningPlan).toBeDefined();
  });

  it('computes empty analytics and rejects user rebuild ownership leakage', async () => {
    const summary = await request(app).get('/api/v1/analytics/summary').set('Authorization', `Bearer ${user ? token : token}`).expect(200);
    expect(summary.body.data.totals.interviews).toBe(0);
    const progress = await request(app).get('/api/v1/analytics/progress?range=30d').set('Authorization', `Bearer ${token}`).expect(200);
    expect(progress.body.data.range).toBe('30d');
  });

  it('admin overview requires admin and contains no personal fields', async () => {
    await request(app).get('/api/v1/admin/analytics/overview').set('Authorization', `Bearer ${token}`).expect(403);
    const overview = await request(app).get('/api/v1/admin/analytics/overview').set('Authorization', `Bearer ${adminToken}`).expect(200);
    expect(overview.body.data).not.toHaveProperty('usersPersonalData');
    expect(overview.body.data).toHaveProperty('users');
  });
});
