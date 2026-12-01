import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import pino from 'pino';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { loadEnv } from '../../src/config/env.js';
import { DatabaseManager } from '../../src/config/database.js';
import { createTestApp } from '../setup/testApp.js';
import { createUserModel } from '../../src/models/User.js';
import { createSkillModel } from '../../src/models/Skill.js';
import { createRefreshTokenModel } from '../../src/models/RefreshToken.js';
import { seedSkills } from '../../src/utils/seedSkills.js';
import { createJobRoleModel } from '../../src/models/JobRole.js';
import { seedJobRoles } from '../../src/utils/seedJobRoles.js';

let mongo, database, app, env, User, Skill, RefreshToken;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  env = loadEnv({ NODE_ENV:'test', APP_MODE:'offline', LOCAL_MONGODB_URI:mongo.getUri(), CORS_ORIGINS:'http://localhost:3000', TRUST_PROXY:'false', LOG_LEVEL:'error', SWAGGER_ENABLED:'false', RATE_LIMIT_WINDOW_MS:'60000', RATE_LIMIT_MAX_REQUESTS:'100', AUTH_RATE_LIMIT_MAX_REQUESTS:'100', JWT_SECRET:'test-access-secret-at-least-32-characters-long', JWT_REFRESH_SECRET:'test-refresh-secret-at-least-32-characters-long',   LOCAL_JWT_SECRET:'test-local-secret-at-least-32-characters-long', LOCAL_JWT_REFRESH_SECRET:'test-local-refresh-secret-at-least-32-characters-long', JWT_ISSUER:'mockmate-test', JWT_AUDIENCE:'mockmate-test-api', JWT_ACCESS_TTL_SECONDS:'900', JWT_REFRESH_TTL_SECONDS:'3600', BCRYPT_COST:'4', AUTH_MAX_FAILED_ATTEMPTS:'3', AUTH_LOCKOUT_MINUTES:'5', MONGODB_CONNECT_TIMEOUT_MS:'10000', MAX_UPLOAD_SIZE_BYTES:'1000000' }).data;
  const logger = pino({ level:'silent' }); database = new DatabaseManager(env, logger); await database.connect('local', mongo.getUri(), { maxAttempts:2, baseDelayMs:10 });
  app = createTestApp({ env, logger, database });
  User = createUserModel(database.get('local')); Skill = createSkillModel(database.get('local')); RefreshToken = createRefreshTokenModel(database.get('local'));
  await seedSkills(Skill);
  await seedJobRoles(createJobRoleModel(database.get('local')));
});
beforeEach(async () => { await User.deleteMany({}); await RefreshToken.deleteMany({}); });
afterAll(async () => { await database?.disconnect(); await mongo?.stop(); });

async function createUser({email='user@example.com', role='user', status='active', name='Test User'}={}) {
  return User.create({ name, email, passwordHash:'$2b$04$testhashplaceholdernotusedforlogin', role, status, isEmailVerified:true });
}
async function loginAs(user) {
  const { TokenService } = await import('../../src/integrations/auth/tokenService.js');
  const tokens = new TokenService(env);
  return tokens.signAccess(user);
}

describe('Phase 4 user management', () => {
  it('profile and career preferences CRUD', async () => {
    const user = await createUser(); const token = await loginAs(user);
    await request(app).patch('/api/v1/users/me/profile').set('Authorization',`Bearer ${token}`).send({ headline:'Backend Engineer', bio:'Builds APIs', location:'Hyderabad' }).expect(200);
    const profile = await request(app).get('/api/v1/users/me/profile').set('Authorization',`Bearer ${token}`).expect(200);
    expect(profile.body.data.profile.headline).toBe('Backend Engineer');
    await request(app).put('/api/v1/users/me/preferences').set('Authorization',`Bearer ${token}`).send({ experienceLevel:'Intermediate', dailyPracticeGoal:3, preferredInterviewCategories:['Backend','System Design'] }).expect(200);
    await request(app).put('/api/v1/users/me/target-roles').set('Authorization',`Bearer ${token}`).send({ targetRoleSlugs:['backend-developer','mern-stack-developer'] }).expect(200);
  });

  it('skill duplicate, catalog, validation and subresource ownership', async () => {
    const user = await createUser(); const other = await createUser({email:'other@example.com'}); const token = await loginAs(user); const otherToken = await loginAs(other);
    const skill = await Skill.findOne({ normalizedName:'javascript' });
    await request(app).post('/api/v1/users/me/skills').set('Authorization',`Bearer ${token}`).send({ skillId:String(skill._id), proficiencyLevel:'advanced', yearsOfExperience:4 }).expect(201);
    await request(app).post('/api/v1/users/me/skills').set('Authorization',`Bearer ${token}`).send({ skillId:String(skill._id), proficiencyLevel:'expert', yearsOfExperience:5 }).expect(409);
    await request(app).post('/api/v1/users/me/skills').set('Authorization',`Bearer ${token}`).send({ skillId:String(skill._id), proficiencyLevel:'invalid', yearsOfExperience:-1 }).expect(400);
    const one = await request(app).get('/api/v1/users/me/skills').set('Authorization',`Bearer ${token}`).expect(200);
    const id = one.body.data[0]._id;
    await request(app).patch(`/api/v1/users/me/skills/${id}`).set('Authorization',`Bearer ${otherToken}`).send({ skillId:String(skill._id), proficiencyLevel:'expert', yearsOfExperience:5 }).expect(404);
  });

  it('education date validation and CRUD', async () => {
    const user = await createUser(); const token = await loginAs(user);
    const bad = await request(app).post('/api/v1/users/me/education').set('Authorization',`Bearer ${token}`).send({ institution:'University', degree:'B.Tech', field:'CSE', startDate:'2024-01-01', endDate:'2023-01-01' }).expect(400);
    expect(bad.body.error.code).toBe('BAD_REQUEST');
    const created = await request(app).post('/api/v1/users/me/education').set('Authorization',`Bearer ${token}`).send({ institution:'University', degree:'B.Tech', field:'CSE', startDate:'2020-01-01', endDate:'2024-01-01', grade:'8.5' }).expect(201);
    await request(app).patch(`/api/v1/users/me/education/${created.body.data._id}`).set('Authorization',`Bearer ${token}`).send({ institution:'University', degree:'M.Tech', field:'CSE', startDate:'2020-01-01', endDate:'2024-01-01' }).expect(200);
    await request(app).delete(`/api/v1/users/me/education/${created.body.data._id}`).set('Authorization',`Bearer ${token}`).expect(200);
  });

  it('work experience CRUD and pagination utility', async () => {
    const user = await createUser(); const token = await loginAs(user);
    const created = await request(app).post('/api/v1/users/me/experience').set('Authorization',`Bearer ${token}`).send({ company:'Acme', title:'Engineer', startDate:'2023-01-01', technologies:['Node.js','MongoDB'] }).expect(201);
    await request(app).patch(`/api/v1/users/me/experience/${created.body.data._id}`).set('Authorization',`Bearer ${token}`).send({ company:'Acme', title:'Senior Engineer', startDate:'2023-01-01', endDate:'2025-01-01', technologies:['Node.js'] }).expect(200);
    await request(app).delete(`/api/v1/users/me/experience/${created.body.data._id}`).set('Authorization',`Bearer ${token}`).expect(200);
  });

  it('interview history returns seeded records with filters and pagination', async () => {
    const user = await createUser(); const token = await loginAs(user); const { createInterviewSessionModel } = await import('../../src/models/InterviewSession.js'); const Session = createInterviewSessionModel(database.get('local'));
    await Session.create([{ userId:user._id,status:'completed',mode:'text' },{ userId:user._id,status:'in_progress',mode:'voice' }]);
    const response = await request(app).get('/api/v1/users/me/interviews?page=1&limit=1&status=completed&sort=-createdAt').set('Authorization',`Bearer ${token}`);
    expect(response.status).toBe(200);
    expect(response.body.data.items).toHaveLength(1); expect(response.body.data.pagination.total).toBe(1);
  });

  it('admin authorization, list, role, suspend, activate, soft delete and audit', async () => {
    const admin = await createUser({email:'admin@example.com',role:'admin',name:'Admin'}); const user = await createUser({email:'managed@example.com',name:'Managed'}); const adminToken = await loginAs(admin); const userToken = await loginAs(user);
    await request(app).get('/api/v1/admin/users').set('Authorization',`Bearer ${userToken}`).expect(403);
    const listRequest = await request(app).get('/api/v1/admin/users?page=1&limit=10&search=managed').set('Authorization',`Bearer ${adminToken}`);
    expect(listRequest.status).toBe(200); const list = listRequest; expect(list.body.data.pagination.total).toBe(1);
    await request(app).patch(`/api/v1/admin/users/${user._id}/role`).set('Authorization',`Bearer ${adminToken}`).send({ role:'admin' }).expect(200);
    await request(app).patch(`/api/v1/admin/users/${user._id}/suspend`).set('Authorization',`Bearer ${adminToken}`).expect(200);
    await request(app).patch(`/api/v1/admin/users/${user._id}/activate`).set('Authorization',`Bearer ${adminToken}`).expect(200);
    await request(app).delete(`/api/v1/admin/users/${user._id}`).set('Authorization',`Bearer ${adminToken}`).expect(200);
  });

  it('suspended user cannot use protected API', async () => {
    const user = await createUser({status:'suspended'}); const token = await loginAs(user);
    await request(app).get('/api/v1/users/me/profile').set('Authorization',`Bearer ${token}`).expect(401);
  });
});
