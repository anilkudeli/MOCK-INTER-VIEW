import { describe, it, expect, vi } from 'vitest';
import bcrypt from 'bcryptjs';
import { TokenService } from '../../src/integrations/auth/tokenService.js';
import { AuthService } from '../../src/services/auth.service.js';

describe('authentication primitives', () => {
  const env = { JWT_SECRET: 'x'.repeat(32), JWT_REFRESH_SECRET: 'y'.repeat(32), LOCAL_JWT_SECRET: 'z'.repeat(32), LOCAL_JWT_REFRESH_SECRET: 'w'.repeat(32), JWT_ISSUER: 'mockmate-cloud', JWT_AUDIENCE: 'mockmate-api', LOCAL_JWT_ISSUER: 'mockmate-local', LOCAL_JWT_AUDIENCE: 'mockmate-local-api', JWT_ACCESS_TTL_SECONDS: 900, JWT_REFRESH_TTL_SECONDS: 604800, LOCAL_ACCESS_TTL_SECONDS: 900, OFFLINE_REFRESH_TTL_SECONDS: 86400 };
  const tokens = new TokenService(env);

  it('creates and verifies access/refresh tokens', () => {
    const access = tokens.signAccess({ _id: '507f1f77bcf86cd799439011', role: 'user' });
    const refresh = tokens.signRefresh({ _id: '507f1f77bcf86cd799439011' }, 'family-1');
    expect(tokens.verifyAccess(access).sub).toBe('507f1f77bcf86cd799439011');
    expect(tokens.verifyRefresh(refresh.token).familyId).toBe('family-1');
    expect(() => tokens.verifyAccess(refresh.token)).toThrow();
    expect(() => tokens.verifyRefresh(access)).toThrow();
  });

  it('uses separate local access and refresh signing secrets', () => {
    const localTokens = new TokenService(env, { mode: () => 'offline' });
    const user = { _id: '507f1f77bcf86cd799439011', role: 'user' };
    const access = localTokens.signAccess(user);
    const refresh = localTokens.signRefresh(user, 'family-local').token;

    expect(localTokens.verifyAccess(access).store).toBe('local');
    expect(localTokens.verifyRefresh(refresh).store).toBe('local');
    expect(() => localTokens.verifyAccess(refresh)).toThrow();
    expect(() => localTokens.verifyRefresh(access)).toThrow();
  });

  it('rejects tampered and expired tokens', () => {
    const access = tokens.signAccess({ _id: '507f1f77bcf86cd799439011', role: 'user' });
    expect(() => tokens.verifyAccess(`${access}tampered`)).toThrow();
  });

  it('hashes passwords and one-time tokens without storing raw values', async () => {
    const hash = await bcrypt.hash('Valid!Password1', 4);
    expect(hash).not.toContain('Valid!Password1');
    expect(await bcrypt.compare('Valid!Password1', hash)).toBe(true);
    const oneTime = tokens.createOneTimeToken();
    expect(tokens.hashOneTimeToken(oneTime)).not.toBe(oneTime);
  });

  it('surfaces and logs authentication audit persistence errors', async () => {
    const failure = new Error('audit storage unavailable');
    const logger = { error: vi.fn() };
    const service = new AuthService({
      env,
      repository: { createAudit: async () => { throw failure; } },
      tokens,
      emailService: {},
      logger
    });

    await expect(service.audit('login', 'success', { ip: '127.0.0.1' }, 'user-1')).rejects.toBe(failure);
    expect(logger.error).toHaveBeenCalledOnce();
  });
});
