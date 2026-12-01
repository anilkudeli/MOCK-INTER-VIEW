import { describe, it, expect } from 'vitest';
import { loadEnv } from '../../src/config/env.js';

describe('environment configuration', () => {
  it('loads valid offline configuration', () => {
    const result = loadEnv({ NODE_ENV: 'test', APP_MODE: 'offline', LOCAL_MONGODB_URI: 'mongodb://127.0.0.1:27017/mockmate',     LOCAL_JWT_SECRET: 'test-local-secret-at-least-32-characters-long', LOCAL_JWT_REFRESH_SECRET: 'test-local-refresh-secret-at-least-32-characters-long', PORT: '5001' }, { throw: false });
    expect(result.success).toBe(true);
    expect(result.data.APP_MODE).toBe('offline');
    expect(result.data.PORT).toBe(5001);
  });

  it('fails invalid mode and invalid port', () => {
    const result = loadEnv({ NODE_ENV: 'test', APP_MODE: 'sometimes', PORT: '-1' }, { throw: false });
    expect(result.success).toBe(false);
    expect(result.details.length).toBeGreaterThan(0);
  });

  it('requires cloud/local database URI outside offline mode', () => {
    const result = loadEnv({ NODE_ENV: 'test', APP_MODE: 'online' }, { throw: false });
    expect(result.success).toBe(false);
  });

  it('requires a separate local refresh signing secret for offline authentication', () => {
    const result = loadEnv({
      NODE_ENV: 'test',
      APP_MODE: 'offline',
      LOCAL_MONGODB_URI: 'mongodb://127.0.0.1:27017/mockmate',
      LOCAL_JWT_SECRET: 'test-local-secret-at-least-32-characters-long'
    }, { throw: false });
    expect(result.success).toBe(false);
    expect(result.details.some((issue) => issue.path === 'LOCAL_JWT_REFRESH_SECRET')).toBe(true);
  });

  it('treats blank optional template values as unset and applies defaults', () => {
    const result = loadEnv({
      NODE_ENV: '',
      APP_MODE: 'offline',
      LOCAL_MONGODB_URI: 'mongodb://127.0.0.1:27017/mockmate',
      JWT_SECRET: '',
      JWT_REFRESH_SECRET: '',
      LOCAL_JWT_SECRET: 'test-local-secret-at-least-32-characters-long',
      LOCAL_JWT_REFRESH_SECRET: 'test-local-refresh-secret-at-least-32-characters-long',
      LOG_LEVEL: '',
      PORT: ''
    }, { throw: false });

    expect(result.success).toBe(true);
    expect(result.data.NODE_ENV).toBe('development');
    expect(result.data.LOG_LEVEL).toBe('info');
  });
});
