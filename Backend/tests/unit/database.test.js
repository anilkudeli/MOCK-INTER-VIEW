import { describe, it, expect } from 'vitest';
import pino from 'pino';
import { DatabaseManager } from '../../src/config/database.js';

describe('database connection manager', () => {
  it('reports disconnected and handles connection failure with retries', async () => {
    const logger = pino({ level: 'silent' });
    const env = { APP_MODE: 'offline', MONGODB_CONNECT_TIMEOUT_MS: 100, NODE_ENV: 'test' };
    const database = new DatabaseManager(env, logger);
    await expect(database.connect('local', 'mongodb://127.0.0.1:1/mockmate', { maxAttempts: 1, baseDelayMs: 1 })).rejects.toThrow();
    expect(database.status().local.status).toBe('disconnected');
  });

  it('selects local in offline mode and cloud in online mode', () => {
    const logger = pino({ level: 'silent' });
    const offline = new DatabaseManager({ APP_MODE: 'offline' }, logger);
    const online = new DatabaseManager({ APP_MODE: 'online' }, logger);
    offline.connections.set('local', { readyState: 1 });
    online.connections.set('cloud', { readyState: 1 });
    expect(offline.selectConnection()).toBe(offline.get('local'));
    expect(online.selectConnection()).toBe(online.get('cloud'));
  });
});
