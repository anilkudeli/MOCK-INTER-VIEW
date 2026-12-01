import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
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
import { createJobRoleModel } from '../../src/models/JobRole.js';
import { seedJobRoles } from '../../src/utils/seedJobRoles.js';
import { TokenService } from '../../src/integrations/auth/tokenService.js';
import { InterviewRepository } from '../../src/repositories/interview.repository.js';
import { InterviewService } from '../../src/services/interview.service.js';

let mongo, database, app, env, User, Session, Question, Answer, JobRole;
let tokenService, user, otherUser, token, otherToken, role;
const makeQuestions = (count = 3) => ({
  provider: 'mock-provider',
  model: 'mock-model',
  promptVersion: 'v1',
  questions: Array.from({ length: count }, (_, index) => ({
    text: `Question ${index + 1}?`, category: 'Backend', difficulty: 'medium', type: 'main'
  }))
});
const mockAI = {
  generateQuestions: vi.fn(async (input) => makeQuestions(input.count)),
  generateFollowUp: vi.fn(async () => ({
    ...makeQuestions(1),
    questions: [{ text: 'Can you explain why?', category: 'Backend', difficulty: 'medium', type: 'follow_up' }]
  })),
  generateText: vi.fn(),
  status: vi.fn(async () => ({ status: 'not_configured' }))
};

async function loginAs(account) {
  return tokenService.signAccess(account);
}

async function createSession(account = user, operationId = `operation-${Math.random().toString(36).slice(2, 12)}`) {
  const response = await request(app).post('/api/v1/interviews')
    .set('Authorization', `Bearer ${account === user ? token : otherToken}`)
    .send({
      jobRoleId: String(role._id), experienceLevel: 'Intermediate', difficulty: 'medium',
      categories: ['Backend'], durationMinutes: 30, mode: 'text', questionCount: 3, operationId
    });
  expect(response.status).toBe(201);
  return response.body.data;
}

async function startAndGenerate(account = user) {
  const session = await createSession(account);
  const auth = `Bearer ${account === user ? token : otherToken}`;
  await request(app).post(`/api/v1/interviews/${session._id}/start`).set('Authorization', auth).expect(200);
  await request(app).post(`/api/v1/interviews/${session._id}/questions/generate`).set('Authorization', auth).send({ count: 3 }).expect(201);
  const next = await request(app).get(`/api/v1/interviews/${session._id}/questions/next`).set('Authorization', auth).expect(200);
  return { session, auth, question: next.body.data.question };
}

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  env = loadEnv({
    NODE_ENV: 'test', APP_MODE: 'offline', LOCAL_MONGODB_URI: mongo.getUri(),
    CORS_ORIGINS: 'http://localhost:3000', LOG_LEVEL: 'error', SWAGGER_ENABLED: 'false',
    RATE_LIMIT_WINDOW_MS: '60000', RATE_LIMIT_MAX_REQUESTS: '200', AI_RATE_LIMIT_MAX_REQUESTS: '100',
    AUTH_RATE_LIMIT_MAX_REQUESTS: '100', JWT_SECRET: 'test-access-secret-at-least-32-characters-long',
    JWT_REFRESH_SECRET: 'test-refresh-secret-at-least-32-characters-long', LOCAL_JWT_SECRET: 'test-local-secret-at-least-32-characters-long', LOCAL_JWT_REFRESH_SECRET: 'test-local-refresh-secret-at-least-32-characters-long', JWT_ISSUER: 'mockmate-test',
    JWT_AUDIENCE: 'mockmate-test-api', BCRYPT_COST: '4', MAX_CONCURRENT_INTERVIEW_SESSIONS: '3'
  }).data;
  const logger = pino({ level: 'silent' });
  database = new DatabaseManager(env, logger);
  await database.connect('local', mongo.getUri(), { maxAttempts: 2, baseDelayMs: 10 });
  const connection = database.get('local');
  User = createUserModel(connection);
  Session = createInterviewSessionModel(connection);
  Question = createInterviewQuestionModel(connection);
  Answer = createInterviewAnswerModel(connection);
  JobRole = createJobRoleModel(connection);
  await Promise.all([Session.init(), Question.init(), Answer.init()]);
  await seedJobRoles(JobRole);
  role = await JobRole.findOne({ slug: 'mern-stack-developer' });
  tokenService = new TokenService(env);
  app = createTestApp({ env, logger, database, aiService: mockAI });
});

beforeEach(async () => {
  await Promise.all([User.deleteMany({}), Session.deleteMany({}), Question.deleteMany({}), Answer.deleteMany({})]);
  user = await User.create({ name: 'Interview User', email: 'interview@example.com', passwordHash: 'not-used', isEmailVerified: true });
  otherUser = await User.create({ name: 'Other User', email: 'other-interview@example.com', passwordHash: 'not-used', isEmailVerified: true });
  token = await loginAs(user);
  otherToken = await loginAs(otherUser);
  mockAI.generateQuestions.mockClear();
  mockAI.generateFollowUp.mockClear();
});

afterAll(async () => {
  await database?.disconnect();
  await mongo?.stop();
});

describe('Phase 7 interview management', () => {
  it('creates idempotently and validates interview configuration', async () => {
    const operationId = 'create-operation-0001';
    const first = await createSession(user, operationId);
    const repeated = await createSession(user, operationId);
    expect(String(repeated._id)).toBe(String(first._id));
    const invalid = await request(app).post('/api/v1/interviews').set('Authorization', `Bearer ${token}`)
      .send({ operationId: 'short', jobRoleId: String(role._id), experienceLevel: 'Other', categories: [], durationMinutes: 1 });
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.code).toBe('BAD_REQUEST');
  });

  it('enforces the configured concurrent active-session limit', async () => {
    env.MAX_CONCURRENT_INTERVIEW_SESSIONS = 3;
    await createSession(user, 'active-limit-create-01');
    await createSession(user, 'active-limit-create-02');
    await createSession(user, 'active-limit-create-03');
    const response = await request(app).post('/api/v1/interviews').set('Authorization', `Bearer ${token}`)
      .send({
        jobRoleId: String(role._id), experienceLevel: 'Intermediate', difficulty: 'medium',
        categories: ['Backend'], durationMinutes: 30, mode: 'text', operationId: 'active-limit-create-04'
      }).expect(429);
    expect(response.body.error.code).toBe('TOO_MANY_REQUESTS');
  });

  it('reserves concurrent-session capacity atomically under racing creates', async () => {
    await createSession(user, 'race-active-create-001');
    await createSession(user, 'race-active-create-002');
    const makeRequest = (operationId) => request(app).post('/api/v1/interviews').set('Authorization', `Bearer ${token}`)
      .send({
        jobRoleId: String(role._id), experienceLevel: 'Intermediate', difficulty: 'medium',
        categories: ['Backend'], durationMinutes: 30, mode: 'text', operationId
      });
    const results = await Promise.all([makeRequest('race-active-create-003'), makeRequest('race-active-create-004')]);
    expect(results.map((result) => result.status).sort()).toEqual([201, 429]);
    expect((await User.findById(user._id)).activeInterviewSessionIds).toHaveLength(3);
    expect(await Session.countDocuments({ userId: user._id, deletedAt: null })).toBe(3);
  });

  it('enforces lifecycle transitions, pause/resume timer, and evaluation-ready completion without scores', async () => {
    const session = await createSession();
    const baseTime = new Date();
    let currentTime = baseTime;
    const service = new InterviewService({
      repository: new InterviewRepository({ InterviewSession: Session, InterviewQuestion: Question, InterviewAnswer: Answer, JobRole, User }),
      aiService: mockAI, env, clock: () => currentTime
    });
    await expect(service.pause(session._id, user._id)).rejects.toMatchObject({ statusCode: 409 });
    currentTime = new Date(baseTime.getTime() + 5000);
    const started = await service.start(session._id, user._id);
    currentTime = new Date(baseTime.getTime() + 15000);
    const paused = await service.pause(session._id, user._id);
    expect(paused.accumulatedElapsedSeconds).toBe(10);
    currentTime = new Date(baseTime.getTime() + 60000);
    const resumed = await service.resume(session._id, user._id);
    currentTime = new Date(baseTime.getTime() + 70000);
    const completed = await service.complete(session._id, user._id);
    expect(completed.status).toBe('completed');
    expect(completed.accumulatedElapsedSeconds).toBe(20);
    expect(completed.completedAt).toEqual(currentTime);
    expect(completed.overallScore).toBeNull();
    await expect(service.resume(session._id, user._id)).rejects.toMatchObject({ statusCode: 409 });
    expect(started.status).toBe('in_progress');
    expect(resumed.status).toBe('in_progress');
  });

  it('generates persisted questions, submits idempotently, handles follow-up and tracks progress', async () => {
    const { session, auth, question } = await startAndGenerate();
    const operationId = 'answer-operation-0001';
    const payload = { questionId: String(question._id), answerText: 'I used Node.js and MongoDB.', operationId };
    const answer = await request(app).post(`/api/v1/interviews/${session._id}/answers`).set('Authorization', auth).send(payload).expect(201);
    const retry = await request(app).post(`/api/v1/interviews/${session._id}/answers`).set('Authorization', auth).send(payload).expect(201);
    expect(String(retry.body.data._id)).toBe(String(answer.body.data._id));
    const followUp = await request(app).post(`/api/v1/interviews/${session._id}/questions/${question._id}/follow-up`).set('Authorization', auth).expect(201);
    expect(followUp.body.data.type).toBe('follow_up');
    expect(followUp.body.data.generatedBy.provider).toBe('mock-provider');
    const progress = await request(app).get(`/api/v1/interviews/${session._id}/progress`).set('Authorization', auth).expect(200);
    expect(progress.body.data.answeredCount).toBe(1);
    expect(progress.body.data.totalQuestions).toBe(4);
    expect(progress.body.data.completionPercent).toBe(25);
    const savedQuestions = await Question.find({ sessionId: session._id });
    expect(savedQuestions).toHaveLength(4);
    expect((await request(app).get(`/api/v1/interviews/${session._id}/questions`).set('Authorization', auth).expect(200)).body.data).toHaveLength(4);
    expect((await request(app).get(`/api/v1/interviews/${session._id}/answers`).set('Authorization', auth).expect(200)).body.data).toHaveLength(1);
    expect((await Session.findById(session._id)).aiModel).toBe('mock-model');
    await request(app).post(`/api/v1/interviews/${session._id}/complete`).set('Authorization', auth).expect(200);
    await request(app).post(`/api/v1/interviews/${session._id}/answers`).set('Authorization', auth)
      .send({ questionId: String(savedQuestions[1]._id), answerText: 'After completion', operationId: 'answer-after-complete-1' }).expect(409);
  });

  it('rejects invalid states, unpresented/wrong-session answers and duplicate question submissions', async () => {
    const session = await createSession();
    const auth = `Bearer ${token}`;
    await request(app).post(`/api/v1/interviews/${session._id}/pause`).set('Authorization', auth).expect(409);
    await request(app).post(`/api/v1/interviews/${session._id}/resume`).set('Authorization', auth).expect(409);
    await request(app).post(`/api/v1/interviews/${session._id}/complete`).set('Authorization', auth).expect(409);
    await request(app).post(`/api/v1/interviews/${session._id}/start`).set('Authorization', auth).expect(200);
    await request(app).post(`/api/v1/interviews/${session._id}/questions/generate`).set('Authorization', auth).send({ count: 2 }).expect(201);
    const [first, second] = await Question.find({ sessionId: session._id }).sort({ order: 1 });
    const bad = await request(app).post(`/api/v1/interviews/${session._id}/answers`).set('Authorization', auth)
      .send({ questionId: String(second._id), answerText: 'Skipped question', operationId: 'answer-operation-0002' }).expect(400);
    expect(bad.body.error.code).toBe('BAD_REQUEST');
    await request(app).get(`/api/v1/interviews/${session._id}/questions/next`).set('Authorization', auth).expect(200);
    await request(app).post(`/api/v1/interviews/${session._id}/answers`).set('Authorization', auth)
      .send({ questionId: String(first._id), answerText: 'Answer', operationId: 'answer-operation-0003' }).expect(201);
    await request(app).post(`/api/v1/interviews/${session._id}/answers`).set('Authorization', auth)
      .send({ questionId: String(first._id), answerText: 'Second answer', operationId: 'answer-operation-0004' }).expect(409);
    const otherSession = await createSession(otherUser);
    await request(app).post(`/api/v1/interviews/${otherSession._id}/start`).set('Authorization', `Bearer ${otherToken}`).expect(200);
    await request(app).post(`/api/v1/interviews/${otherSession._id}/questions/generate`).set('Authorization', `Bearer ${otherToken}`).send({ count: 1 }).expect(201);
    const otherQuestion = await Question.findOne({ sessionId: otherSession._id });
    await request(app).post(`/api/v1/interviews/${session._id}/answers`).set('Authorization', auth)
      .send({ questionId: String(otherQuestion._id), answerText: 'Bad', operationId: 'answer-operation-0005' }).expect(400);
  });

  it('enforces ownership, authentication, list filters, and soft deletion', async () => {
    const session = await createSession();
    await request(app).get(`/api/v1/interviews/${session._id}`).set('Authorization', `Bearer ${otherToken}`).expect(404);
    await request(app).get('/api/v1/interviews').expect(401);
    await createSession(user, 'create-operation-filter-1');
    const list = await request(app).get('/api/v1/interviews?page=1&limit=1&status=created&sort=-createdAt')
      .set('Authorization', `Bearer ${token}`).expect(200);
    expect(list.body.data.items).toHaveLength(1);
    expect(list.body.data.pagination.total).toBe(2);
    await request(app).delete(`/api/v1/interviews/${session._id}`).set('Authorization', `Bearer ${token}`).expect(200);
    await request(app).get(`/api/v1/interviews/${session._id}`).set('Authorization', `Bearer ${token}`).expect(404);
  });

  it('cancels created sessions and rejects all subsequent starts', async () => {
    const session = await createSession();
    const auth = `Bearer ${token}`;
    const cancelled = await request(app).post(`/api/v1/interviews/${session._id}/cancel`).set('Authorization', auth).expect(200);
    expect(cancelled.body.data.status).toBe('cancelled');
    await request(app).post(`/api/v1/interviews/${session._id}/start`).set('Authorization', auth).expect(409);
    expect((await User.findById(user._id)).activeInterviewSessionIds).toHaveLength(0);
  });

  it('records elapsed time when an in-progress session is cancelled', async () => {
    const session = await createSession();
    const now = new Date();
    let currentTime = now;
    const service = new InterviewService({
      repository: new InterviewRepository({ InterviewSession: Session, InterviewQuestion: Question, InterviewAnswer: Answer, JobRole, User }),
      aiService: mockAI, env, clock: () => currentTime
    });
    await service.start(session._id, user._id);
    currentTime = new Date(now.getTime() + 12000);
    const cancelled = await service.cancel(session._id, user._id);
    expect(cancelled.accumulatedElapsedSeconds).toBe(12);
  });

  it('exposes working start, pause, and resume API transitions', async () => {
    const session = await createSession();
    const auth = `Bearer ${token}`;
    await request(app).post(`/api/v1/interviews/${session._id}/start`).set('Authorization', auth).expect(200);
    await request(app).post(`/api/v1/interviews/${session._id}/pause`).set('Authorization', auth).expect(200);
    await request(app).post(`/api/v1/interviews/${session._id}/resume`).set('Authorization', auth).expect(200);
    const progress = await request(app).get(`/api/v1/interviews/${session._id}/progress`).set('Authorization', auth).expect(200);
    expect(progress.body.data.status).toBe('in_progress');
  });

  it('handles answer submission races with a single persisted answer', async () => {
    const { session, auth, question } = await startAndGenerate();
    const requests = ['race-operation-0001', 'race-operation-0002'].map((operationId) =>
      request(app).post(`/api/v1/interviews/${session._id}/answers`).set('Authorization', auth)
        .send({ questionId: String(question._id), answerText: 'Concurrent answer', operationId })
    );
    const responses = await Promise.all(requests);
    expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
    expect(await Answer.countDocuments({ sessionId: session._id, questionId: question._id })).toBe(1);
  });

  it('expires stale and over-duration sessions using the expiry service', async () => {
    const session = await createSession();
    const baseTime = new Date();
    let currentTime = baseTime;
    const service = new InterviewService({
      repository: new InterviewRepository({ InterviewSession: Session, InterviewQuestion: Question, InterviewAnswer: Answer, JobRole, User }),
      aiService: mockAI, env: { ...env, INTERVIEW_STALE_MINUTES: 1 }, clock: () => currentTime
    });
    await service.start(session._id, user._id);
    currentTime = new Date(baseTime.getTime() + 31 * 60 * 1000);
    expect(await service.expireStaleSessions()).toBe(1);
    const expired = await Session.findById(session._id);
    expect(expired.status).toBe('expired');
    expect(expired.accumulatedElapsedSeconds).toBe(1800);
    expect((await User.findById(user._id)).activeInterviewSessionIds).toHaveLength(0);
  });

  it('cleans up failed AI generation without persisting partial questions', async () => {
    const session = await createSession();
    await request(app).post(`/api/v1/interviews/${session._id}/start`).set('Authorization', `Bearer ${token}`).expect(200);
    mockAI.generateQuestions.mockRejectedValueOnce(new Error('provider unavailable'));
    await request(app).post(`/api/v1/interviews/${session._id}/questions/generate`).set('Authorization', `Bearer ${token}`).send({ count: 2 }).expect(500);
    expect(await Question.countDocuments({ sessionId: session._id })).toBe(0);
    expect((await Session.findById(session._id)).questionGenerationStatus).toBe('not_started');
  });
});
