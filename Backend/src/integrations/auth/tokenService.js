import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';

export class TokenService {
  constructor(env, modeManager = null) { this.env = env; this.modeManager = modeManager; }
  currentStore() { return this.modeManager?.mode() === 'offline' ? 'local' : 'cloud'; }
  refreshTtl() { return this.configFor(this.currentStore()).refreshTtl; }
  configFor(store) {
    if (store === 'local') return {
      accessSecret: this.env.LOCAL_JWT_SECRET,
      refreshSecret: this.env.LOCAL_JWT_REFRESH_SECRET,
      issuer: this.env.LOCAL_JWT_ISSUER,
      audience: this.env.LOCAL_JWT_AUDIENCE,
      accessTtl: Math.min(this.env.LOCAL_ACCESS_TTL_SECONDS, 86400),
      refreshTtl: Math.min(this.env.OFFLINE_REFRESH_TTL_SECONDS, 604800)
    };
    return {
      accessSecret: this.env.JWT_SECRET,
      refreshSecret: this.env.JWT_REFRESH_SECRET,
      issuer: this.env.JWT_ISSUER,
      audience: this.env.JWT_AUDIENCE,
      accessTtl: this.env.JWT_ACCESS_TTL_SECONDS,
      refreshTtl: this.env.JWT_REFRESH_TTL_SECONDS
    };
  }
  signAccess(user) {
    const store = this.currentStore();
    const config = this.configFor(store);
    if (!config.accessSecret) throw new Error(`${store === 'local' ? 'LOCAL_JWT_SECRET' : 'JWT_SECRET'} is required`);
    return jwt.sign({ sub: String(user._id), role: user.role, store, type: 'access', tokenVersion: user.authTokenVersion ?? 0 }, config.accessSecret, { issuer: config.issuer, audience: config.audience, expiresIn: config.accessTtl });
  }
  signRefresh(user, familyId) {
    const store = this.currentStore();
    const config = this.configFor(store);
    if (!config.refreshSecret) throw new Error(`${store === 'local' ? 'LOCAL_JWT_SECRET' : 'JWT_REFRESH_SECRET'} is required`);
    const token = jwt.sign({ sub: String(user._id), familyId, type: 'refresh', store, tokenVersion: user.authTokenVersion ?? 0 }, config.refreshSecret, { issuer: config.issuer, audience: config.audience, expiresIn: config.refreshTtl, jwtid: crypto.randomUUID() });
    return { token, hash: this.hashRefresh(token) };
  }
  verify(token, type) {
    const stores = ['cloud', 'local'];
    for (const store of stores) {
      const config = this.configFor(store);
      const secret = type === 'access' ? config.accessSecret : config.refreshSecret;
      if (!secret) continue;
      try {
        const payload = jwt.verify(token, secret, { issuer: config.issuer, audience: config.audience });
        if (payload.store !== store) throw new Error('Token storage issuer mismatch');
        if (payload.type !== type) throw new Error('Token type mismatch');
        return payload;
      } catch (error) {
        if (error.message === 'Token storage issuer mismatch' || error.message === 'Token type mismatch') throw error;
      }
    }
    throw new Error(`Invalid ${type} token`);
  }
  verifyAccess(token) { return this.verify(token, 'access'); }
  verifyRefresh(token) { return this.verify(token, 'refresh'); }
  hashRefresh(token) { return crypto.createHash('sha256').update(token).digest('hex'); }
  hashOneTimeToken(token) { return crypto.createHash('sha256').update(token).digest('hex'); }
  createOneTimeToken() { return crypto.randomBytes(32).toString('hex'); }
}
