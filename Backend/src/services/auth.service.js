import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { BadRequestError, UnauthorizedError, ConflictError, ForbiddenError, TooManyRequestsError, NotFoundError } from '../utils/appError.js';

export class AuthService {
  constructor({ env, repository, tokens, emailService, logger }) {
    Object.assign(this, { env, repository, tokens, emailService, logger });
  }

  async audit(action, outcome, req, actorId = null) {
    try {
      await this.repository.createAudit({ actorId, action, resource: '/api/v1/auth', ip: req.ip || null, outcome });
    } catch (error) {
      this.logger.error({ err: error, action, actorId }, 'Authentication audit event could not be persisted');
      throw error;
    }
  }

  safeUser(user) {
    return { id: String(user._id), name: user.name, email: user.email, role: user.role, isEmailVerified: user.isEmailVerified, status: user.status, lastLoginAt: user.lastLoginAt };
  }

  async register(input, req) {
    const existing = await this.repository.findUserByEmail(input.email);
    if (existing) throw new ConflictError('Email is already registered');
    const passwordHash = await bcrypt.hash(input.password, this.env.BCRYPT_COST);
    const offline = this.tokens.currentStore?.() === 'local';
    const verificationToken = offline ? null : this.tokens.createOneTimeToken();
    const user = await this.repository.createUser({
      name: input.name,
      email: input.email,
      passwordHash,
      isEmailVerified: offline,
      accountOrigin: offline ? 'local' : 'cloud',
      localId: offline ? crypto.randomUUID() : null,
      emailVerificationTokenHash: verificationToken ? this.tokens.hashOneTimeToken(verificationToken) : null,
      emailVerificationExpiresAt: verificationToken ? new Date(Date.now() + this.env.EMAIL_VERIFICATION_TTL_MINUTES * 60000) : null
    });
    await this.repository.createNotification({
      userId: user._id,
      type: 'account',
      title: offline ? 'Offline account created' : 'Verify your email',
      message: offline ? 'This account is stored locally and will need cloud registration before cross-device use.' : 'Please verify your email address to complete account setup.'
    });
    await this.audit('register', 'success', req, user._id);
    const emailDelivery = offline
      ? { mode: 'not_required_offline' }
      : await this.emailService.send({ to: user.email, subject: 'Verify your MockMate account', text: `Verification token: ${verificationToken}` });
    return { user: this.safeUser(user), verificationRequired: !offline, emailDelivery: emailDelivery.mode };
  }

  async login(input, req) {
    const user = await this.repository.findUserByEmail(input.email, true);
    if (!user || user.status !== 'active') {
      await this.audit('login', 'failure', req, null);
      throw new UnauthorizedError('Invalid email or password');
    }
    if (user.lockoutUntil && user.lockoutUntil > new Date()) {
      await this.audit('login', 'failure', req, user._id);
      throw new TooManyRequestsError('Account temporarily locked');
    }
    const valid = await bcrypt.compare(input.password, user.passwordHash);
    if (!valid) {
      const attempts = (user.failedLoginAttempts || 0) + 1;
      const update = { failedLoginAttempts: attempts };
      if (attempts >= this.env.AUTH_MAX_FAILED_ATTEMPTS) update.lockoutUntil = new Date(Date.now() + this.env.AUTH_LOCKOUT_MINUTES * 60000);
      await this.repository.updateUser(user._id, update);
      await this.audit('login', 'failure', req, user._id);
      throw new UnauthorizedError('Invalid email or password');
    }
    if (!user.isEmailVerified) {
      await this.audit('login', 'failure', req, user._id);
      throw new ForbiddenError('Email verification required');
    }
    await this.repository.updateUser(user._id, { failedLoginAttempts: 0, lockoutUntil: null, lastLoginAt: new Date() });
    let offlineCredentialCached = false;
    if (this.tokens.currentStore?.() === 'cloud' && this.repository.cacheOfflineCredential) {
      try {
        const cached = await this.repository.cacheOfflineCredential(user);
        offlineCredentialCached = cached.cached;
        if (!cached.cached) this.logger.warn({ reason: cached.reason, userId: String(user._id) }, 'Offline credential bootstrap was not completed');
      } catch (error) {
        this.logger.warn({ err: error, userId: String(user._id) }, 'Offline credential bootstrap failed');
      }
    }
    const result = await this.issueSession(user, req);
    await this.audit('login', 'success', req, user._id);
    return { user: this.safeUser(user), offlineCredentialCached, ...result };
  }

  async issueSession(user, req) {
    const familyId = crypto.randomUUID();
    const refresh = this.tokens.signRefresh(user, familyId);
    await this.repository.createRefresh({
      userId: user._id,
      tokenHash: refresh.hash,
      tokenFamilyId: familyId,
      expiresAt: new Date(Date.now() + this.tokens.refreshTtl() * 1000),
      ip: req.ip || null,
      userAgent: req.get('user-agent') || null,
      createdByIp: req.ip || null
    });
    return { accessToken: this.tokens.signAccess(user), refreshToken: refresh.token };
  }

  async refresh(refreshToken, req) {
    let payload;
    try { payload = this.tokens.verifyRefresh(refreshToken); } catch { throw new UnauthorizedError('Invalid or expired refresh token'); }
    const hash = this.tokens.hashRefresh(refreshToken);
    const session = await this.repository.findRefreshByHash(hash);
    if (!session) throw new UnauthorizedError('Invalid refresh token');
    if (session.revokedAt) {
      await this.repository.revokeFamily(session.tokenFamilyId);
      await this.audit('refresh_token_reuse', 'failure', req, session.userId);
      throw new UnauthorizedError('Refresh token reuse detected');
    }
    if (session.expiresAt <= new Date()) throw new UnauthorizedError('Invalid or expired refresh token');
    const user = await this.repository.findUserById(session.userId);
    if (!user || user.status !== 'active') throw new UnauthorizedError('Account is unavailable');
    if (Number(payload.tokenVersion ?? 0) !== Number(user.authTokenVersion ?? 0)) throw new UnauthorizedError('Refresh token has been revoked');

    const nextRefresh = this.tokens.signRefresh(user, payload.familyId);
    await this.repository.replaceRefresh(session._id, nextRefresh.hash);
    await this.repository.createRefresh({
      userId: user._id,
      tokenHash: nextRefresh.hash,
      tokenFamilyId: payload.familyId,
      expiresAt: new Date(Date.now() + this.tokens.refreshTtl() * 1000),
      ip: req.ip || null,
      userAgent: req.get('user-agent') || null,
      createdByIp: req.ip || null
    });
    await this.audit('refresh', 'success', req, user._id);
    return { accessToken: this.tokens.signAccess(user), refreshToken: nextRefresh.token };
  }

  async logout(userId, refreshToken, all, req) {
    if (all) await this.repository.revokeUserSessions(userId);
    else if (refreshToken) {
      const session = await this.repository.findRefreshByHash(this.tokens.hashRefresh(refreshToken));
      if (session) await this.repository.revokeRefresh(session._id);
    }
    await this.repository.revokeAccessTokens(userId);
    await this.audit('logout', 'success', req, userId);
  }

  async forgotPassword(email, req) {
    const user = await this.repository.findUserByEmail(email);
    if (user) {
      const token = this.tokens.createOneTimeToken();
      await this.repository.updateUser(user._id, { passwordResetTokenHash: this.tokens.hashOneTimeToken(token), passwordResetExpiresAt: new Date(Date.now() + this.env.PASSWORD_RESET_TTL_MINUTES * 60000) });
      await this.emailService.send({ to: user.email, subject: 'Reset your MockMate password', text: `Password reset token: ${token}` });
      await this.repository.createNotification({ userId: user._id, type: 'security', title: 'Password reset requested', message: 'A password reset was requested for this account.' });
    }
    await this.audit('forgot_password', 'success', req, user?._id || null);
    return { message: 'If the account exists, password reset instructions have been sent' };
  }

  async resetPassword(token, newPassword, req) {
    const hash = this.tokens.hashOneTimeToken(token);
    const users = await this.repository.User.find({ passwordResetTokenHash: hash, passwordResetExpiresAt: { $gt: new Date() }, status: { $ne: 'deleted' } }).select('+passwordResetTokenHash +authTokenVersion');
    if (!users.length) throw new BadRequestError('Reset token is invalid or expired');
    const user = users[0];
    await this.repository.updateUser(user._id, { passwordHash: await bcrypt.hash(newPassword, this.env.BCRYPT_COST), passwordResetTokenHash: null, passwordResetExpiresAt: null, failedLoginAttempts: 0, lockoutUntil: null, authTokenVersion: (user.authTokenVersion || 0) + 1 });
    await this.repository.revokeUserSessions(user._id);
    await this.audit('reset_password', 'success', req, user._id);
    return { message: 'Password reset successful' };
  }

  async changePassword(userId, currentPassword, newPassword, req) {
    const user = await this.repository.findUserById(userId, true);
    if (!user || !(await bcrypt.compare(currentPassword, user.passwordHash))) throw new UnauthorizedError('Current password is incorrect');
    await this.repository.updateUser(userId, { passwordHash: await bcrypt.hash(newPassword, this.env.BCRYPT_COST), authTokenVersion: (user.authTokenVersion || 0) + 1 });
    await this.repository.revokeUserSessions(userId);
    await this.audit('change_password', 'success', req, userId);
    return { message: 'Password changed successfully' };
  }

  async verifyEmail(token, req) {
    const hash = this.tokens.hashOneTimeToken(token);
    const user = await this.repository.User.findOne({ emailVerificationTokenHash: hash, emailVerificationExpiresAt: { $gt: new Date() } }).select('+emailVerificationTokenHash');
    if (!user) throw new BadRequestError('Verification token is invalid or expired');
    await this.repository.updateUser(user._id, { isEmailVerified: true, emailVerificationTokenHash: null, emailVerificationExpiresAt: null });
    await this.audit('verify_email', 'success', req, user._id);
    return { message: 'Email verified successfully' };
  }

  async resendVerification(email, req) {
    const user = await this.repository.findUserByEmail(email);
    if (user && !user.isEmailVerified) {
      const token = this.tokens.createOneTimeToken();
      await this.repository.updateUser(user._id, { emailVerificationTokenHash: this.tokens.hashOneTimeToken(token), emailVerificationExpiresAt: new Date(Date.now() + this.env.EMAIL_VERIFICATION_TTL_MINUTES * 60000) });
      await this.emailService.send({ to: user.email, subject: 'Verify your MockMate account', text: `Verification token: ${token}` });
    }
    await this.audit('resend_verification', 'success', req, user?._id || null);
    return { message: 'If the account exists, a verification email will be sent' };
  }

  async me(userId) { const user = await this.repository.findUserById(userId); if (!user || user.status === 'deleted') throw new NotFoundError('Account not found'); return this.safeUser(user); }
  async updateMe(userId, input) { const user = await this.repository.updateUser(userId, { name: input.name }); return this.safeUser(user); }
  async deactivateMe(userId, req) { const user = await this.repository.findUserById(userId); await this.repository.updateUser(userId, { status: 'deleted', authTokenVersion: (user?.authTokenVersion || 0) + 1 }); await this.repository.revokeUserSessions(userId); await this.audit('deactivate_account', 'success', req, userId); return { message: 'Account deactivated' }; }
  async listSessions(userId) { return (await this.repository.listSessions(userId)).map((session) => ({ id: String(session._id), device: session.device, ip: session.ip, userAgent: session.userAgent, createdAt: session.createdAt, expiresAt: session.expiresAt })); }
  async deleteSession(userId, sessionId) {
    const session = await this.repository.RefreshToken.findOne({ _id: sessionId, userId, revokedAt: null });
    if (!session) throw new NotFoundError('Session not found');
    await this.repository.revokeRefresh(session._id);
    await this.repository.revokeAccessTokens(userId);
    return { message: 'Session revoked' };
  }
}
