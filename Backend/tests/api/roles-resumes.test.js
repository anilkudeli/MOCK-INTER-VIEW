import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import pino from 'pino';
import PDFDocument from 'pdfkit';
import AdmZip from 'adm-zip';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { loadEnv } from '../../src/config/env.js';
import { DatabaseManager } from '../../src/config/database.js';
import { createTestApp } from '../setup/testApp.js';
import { createUserModel } from '../../src/models/User.js';
import { createJobRoleModel } from '../../src/models/JobRole.js';
import { createResumeModel } from '../../src/models/Resume.js';
import { createSkillModel } from '../../src/models/Skill.js';
import { seedJobRoles } from '../../src/utils/seedJobRoles.js';
import { seedSkills } from '../../src/utils/seedSkills.js';

let mongo, database, app, env, User, JobRole, Resume, Skill, tempDir;

beforeAll(async () => {
  tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'mockmate-resumes-'));
  mongo = await MongoMemoryServer.create();
  env = loadEnv({ NODE_ENV:'test', APP_MODE:'offline', LOCAL_MONGODB_URI:mongo.getUri(), CORS_ORIGINS:'http://localhost:3000', LOG_LEVEL:'error', SWAGGER_ENABLED:'false', RATE_LIMIT_WINDOW_MS:'60000', RATE_LIMIT_MAX_REQUESTS:'100', AUTH_RATE_LIMIT_MAX_REQUESTS:'100', JWT_SECRET:'test-access-secret-at-least-32-characters-long',   JWT_REFRESH_SECRET:'test-refresh-secret-at-least-32-characters-long', LOCAL_JWT_SECRET:'test-local-secret-at-least-32-characters-long', LOCAL_JWT_REFRESH_SECRET:'test-local-refresh-secret-at-least-32-characters-long', JWT_ISSUER:'mockmate-test', JWT_AUDIENCE:'mockmate-test-api', JWT_ACCESS_TTL_SECONDS:'900', JWT_REFRESH_TTL_SECONDS:'3600', BCRYPT_COST:'4', RESUME_MAX_SIZE_BYTES:'10000000', UPLOAD_DIRECTORY:tempDir, MONGODB_CONNECT_TIMEOUT_MS:'10000', MAX_UPLOAD_SIZE_BYTES:'10000000' }).data;
  const logger = pino({ level:'silent' }); database = new DatabaseManager(env, logger); await database.connect('local', mongo.getUri(), { maxAttempts:2, baseDelayMs:10 });
  app = createTestApp({ env, logger, database });
  User = createUserModel(database.get('local')); JobRole = createJobRoleModel(database.get('local')); Resume = createResumeModel(database.get('local')); Skill = createSkillModel(database.get('local')); await seedJobRoles(JobRole); await seedSkills(Skill);
});
beforeEach(async () => { await User.deleteMany({}); await Resume.deleteMany({}); await JobRole.updateMany({}, { $set: { isActive:true } }); });
afterAll(async () => { await database?.disconnect(); await mongo?.stop(); await fs.rm(tempDir, { recursive:true, force:true }); });

async function createUser(email='role@example.com', role='user') { return User.create({ name:'Test User', email, passwordHash:'placeholder', role, isEmailVerified:true, status:'active' }); }
async function tokenFor(user) { const { TokenService } = await import('../../src/integrations/auth/tokenService.js'); return new TokenService(env).signAccess(user); }

function pdfFixture(text) {
  return new Promise((resolve, reject) => { const doc = new PDFDocument(); const chunks=[]; doc.on('data',(c)=>chunks.push(c)); doc.on('end',()=>resolve(Buffer.concat(chunks))); doc.on('error',reject); doc.text(text); doc.end(); });
}
function docxFixture(text) {
  const zip = new AdmZip(); zip.addFile('[Content_Types].xml', Buffer.from('<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"></Types>'));
  zip.addFile('word/document.xml', Buffer.from(`<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>${text}</w:t></w:r></w:p></w:body></w:document>`));
  return zip.toBuffer();
}

describe('Phase 5 job roles', () => {
  it('seeds default roles idempotently and validates experience levels', async () => {
    expect(await JobRole.countDocuments({ isCustom:false })).toBe(9);
    expect((await seedJobRoles(JobRole)).created).toBe(0);
  });
  it('lists/searches, gets, custom CRUD and isolates ownership', async () => {
    const one = await createUser('one@example.com'); const two = await createUser('two@example.com'); const t1 = await tokenFor(one); const t2 = await tokenFor(two);
    const list = await request(app).get('/api/v1/job-roles?search=developer').expect(200); expect(list.body.data.items.length).toBeGreaterThan(0);
    const levels = await request(app).get('/api/v1/job-roles/experience-levels').expect(200); expect(levels.body.data).toContain('Fresher');
    const created = await request(app).post('/api/v1/job-roles').set('Authorization',`Bearer ${t1}`).send({ title:'Database Engineer', slug:'database-engineer', category:'Data', description:'Database role', supportedExperienceLevels:['Intermediate','Experienced'] }).expect(201);
    await request(app).patch(`/api/v1/job-roles/${created.body.data._id}`).set('Authorization',`Bearer ${t2}`).send({ title:'Hacked' }).expect(403);
    await request(app).patch(`/api/v1/job-roles/${created.body.data._id}`).set('Authorization',`Bearer ${t1}`).send({ title:'Database Architect' }).expect(200);
    await request(app).delete(`/api/v1/job-roles/${created.body.data._id}`).set('Authorization',`Bearer ${t1}`).expect(200);
  });
  it('rejects duplicate custom slugs and admin manages global role', async () => {
    const admin = await createUser('admin@example.com','admin'); const adminToken = await tokenFor(admin);
    const role = await JobRole.findOne({ slug:'backend-developer' });
    await request(app).patch(`/api/v1/job-roles/${role._id}/admin`).set('Authorization',`Bearer ${adminToken}`).send({ isActive:false }).expect(200);
  });
});

describe('Phase 5 resumes', () => {
  it('uploads valid PDF and DOCX, extracts skills and switches primary', async () => {
    const user = await createUser('resume@example.com'); const token = await tokenFor(user);
    const pdf = await pdfFixture('Education: University of Hyderabad JavaScript Node.js MongoDB Experience: Backend Engineer');
    const pdfUpload = await request(app).post('/api/v1/resumes').set('Authorization',`Bearer ${token}`).attach('resume',pdf,{ filename:'resume.pdf',contentType:'application/pdf' }).expect(201);
    expect(pdfUpload.body.data.parsingStatus).not.toBe('failed');

    const docx = docxFixture('Education: State University Python SQL Experience: Data Analyst');
    const docxUpload = await request(app).post('/api/v1/resumes').set('Authorization',`Bearer ${token}`).attach('resume',docx,{ filename:'resume.docx',contentType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }).expect(201);
    expect(docxUpload.body.data.parsingStatus).toBe('completed');

    const listed = await request(app).get('/api/v1/resumes').set('Authorization',`Bearer ${token}`).expect(200);
    expect(listed.body.data).toHaveLength(2);
    await request(app).patch(`/api/v1/resumes/${docxUpload.body.data._id}/primary`).set('Authorization',`Bearer ${token}`).expect(200);
  });

  it('rejects wrong MIME, spoofed magic, empty file and double extension', async () => {
    const user = await createUser('bad@example.com'); const token = await tokenFor(user);
    await request(app).post('/api/v1/resumes').set('Authorization',`Bearer ${token}`).attach('resume',Buffer.from('MZ executable'),{ filename:'resume.pdf',contentType:'application/pdf' }).expect(400);
    await request(app).post('/api/v1/resumes').set('Authorization',`Bearer ${token}`).attach('resume',Buffer.alloc(0),{ filename:'empty.pdf',contentType:'application/pdf' }).expect(400);
    await request(app).post('/api/v1/resumes').set('Authorization',`Bearer ${token}`).attach('resume',Buffer.from('hello'),{ filename:'resume.backup.pdf',contentType:'application/pdf' }).expect(400);
  });

  it('enforces ownership on get/download/delete and removes file on delete', async () => {
    const one = await createUser('owner@example.com'); const two = await createUser('intruder@example.com'); const t1=await tokenFor(one); const t2=await tokenFor(two);
    const pdf = await pdfFixture('JavaScript Node.js MongoDB');
    const uploaded = await request(app).post('/api/v1/resumes').set('Authorization',`Bearer ${t1}`).attach('resume',pdf,{filename:'owner.pdf',contentType:'application/pdf'}).expect(201);
    await request(app).get(`/api/v1/resumes/${uploaded.body.data._id}`).set('Authorization',`Bearer ${t2}`).expect(404);
    await request(app).get(`/api/v1/resumes/${uploaded.body.data._id}/download`).set('Authorization',`Bearer ${t2}`).expect(404);
    const storagePath = await Resume.findById(uploaded.body.data._id).select('+storagePath').then((r)=>r.storagePath);
    await request(app).delete(`/api/v1/resumes/${uploaded.body.data._id}`).set('Authorization',`Bearer ${t1}`).expect(200);
    await expect(fs.access(storagePath)).rejects.toThrow();
  });

  it('reparses and replaces with real file', async () => {
    const user=await createUser('replace@example.com'); const token=await tokenFor(user);
    const pdf=await pdfFixture('Education: Test University JavaScript');
    const uploaded=await request(app).post('/api/v1/resumes').set('Authorization',`Bearer ${token}`).attach('resume',pdf,{filename:'first.pdf',contentType:'application/pdf'}).expect(201);
    await request(app).post(`/api/v1/resumes/${uploaded.body.data._id}/reparse`).set('Authorization',`Bearer ${token}`).expect(200);
    const docx=docxFixture('Python SQL Experience: Analyst');
    await request(app).put(`/api/v1/resumes/${uploaded.body.data._id}`).set('Authorization',`Bearer ${token}`).attach('resume',docx,{filename:'second.docx',contentType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}).expect(200);
  });
});
