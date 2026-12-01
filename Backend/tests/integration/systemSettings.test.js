import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import pino from 'pino';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { DatabaseManager } from '../../src/config/database.js';
import { createSystemSettingsModel } from '../../src/models/SystemSettings.js';
import { SystemSettingsRepository } from '../../src/repositories/systemSettings.repository.js';
import { SystemSettingsService } from '../../src/services/systemSettings.service.js';

let mongo;
let database;
let service;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  database = new DatabaseManager({ APP_MODE: 'offline', MONGODB_CONNECT_TIMEOUT_MS: 10000 }, pino({ level: 'silent' }));
  await database.connect('local', mongo.getUri(), { maxAttempts: 2, baseDelayMs: 10 });
  const model = createSystemSettingsModel(database.get('local'));
  service = new SystemSettingsService(new SystemSettingsRepository(model));
});

afterAll(async () => { await database?.disconnect(); await mongo?.stop(); });

describe('SystemSettings service/repository', () => {
  it('creates, updates, lists and deletes a setting', async () => {
    await service.set('practice_goal', 3);
    await service.set('practice_goal', 5);
    expect((await service.get('practice_goal')).value).toBe(5);
    expect((await service.list()).some((item) => item.key === 'practice_goal')).toBe(true);
    await service.remove('practice_goal');
    await expect(service.get('practice_goal')).rejects.toThrow('not found');
  });

  it('rejects invalid keys', async () => {
    await expect(service.set('bad key', true)).rejects.toThrow('Invalid setting key');
  });

  it('redacts secret setting values', async () => {
    await service.set('mail_password', 'super-secret', { isSecret: true });
    expect((await service.get('mail_password')).value).toBe('[REDACTED]');
  });
});
