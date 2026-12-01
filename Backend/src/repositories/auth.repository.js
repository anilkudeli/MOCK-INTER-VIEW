export class AuthRepository {
  constructor({ User, RefreshToken, Notification, AuditLog, LocalUser = null }) {
    Object.assign(this, { User, RefreshToken, Notification, AuditLog, LocalUser });
  }

  async createUser(data) { return this.User.create(data); }
  async findUserByEmail(email, withPassword = false) {
    let query = this.User.findOne({ email: String(email).trim().toLowerCase() }).select('+authTokenVersion');
    if (withPassword) query = query.select('+passwordHash');
    return query;
  }
  async findUserById(id, withPassword = false) {
    let query = this.User.findById(id).select('+authTokenVersion');
    if (withPassword) query = query.select('+passwordHash');
    return query;
  }
  async updateUser(id, update) { return this.User.findByIdAndUpdate(id, update, { returnDocument: 'after', runValidators: true }); }
  async revokeAccessTokens(userId) {
    return this.User.findByIdAndUpdate(userId, { $inc: { authTokenVersion: 1 } }, { returnDocument: 'after' });
  }

  async createRefresh(data) { return this.RefreshToken.create(data); }
  async findRefreshByHash(hash) { return this.RefreshToken.findOne({ tokenHash: hash }); }
  async revokeFamily(familyId, replacedByTokenHash = null) {
    return this.RefreshToken.updateMany({ tokenFamilyId: familyId, revokedAt: null }, { $set: { revokedAt: new Date(), replacedByTokenHash } });
  }
  async revokeUserSessions(userId) {
    return this.RefreshToken.updateMany({ userId, revokedAt: null }, { $set: { revokedAt: new Date() } });
  }
  async revokeRefresh(id) {
    return this.RefreshToken.findByIdAndUpdate(id, { $set: { revokedAt: new Date() } }, { returnDocument: 'after' });
  }
  async replaceRefresh(id, hash) {
    return this.RefreshToken.findByIdAndUpdate(id, { $set: { revokedAt: new Date(), replacedByTokenHash: hash } }, { returnDocument: 'after' });
  }
  async listSessions(userId) { return this.RefreshToken.find({ userId, revokedAt: null, expiresAt: { $gt: new Date() } }).sort({ createdAt: -1 }).lean(); }

  async createNotification(data) { return this.Notification.create(data); }
  async createAudit(data) { return this.AuditLog.create(data); }

  async cacheOfflineCredential(user) {
    if (!this.LocalUser) return { cached: false, reason: 'local_store_unavailable' };
    const userId = String(user._id);
    const existing = await this.LocalUser.findOne({ email: user.email }).select('+passwordHash');
    if (existing && existing.cloudUserId !== userId) return { cached: false, reason: 'local_email_collision' };
    if (existing) {
      existing.passwordHash = user.passwordHash;
      existing.cloudUserId = userId;
      existing.accountOrigin = 'cloud';
      existing.isEmailVerified = user.isEmailVerified;
      existing.status = user.status;
      existing.authTokenVersion = user.authTokenVersion ?? 0;
      await existing.save();
      return { cached: true };
    }
    await this.LocalUser.create({
      _id: user._id,
      cloudUserId: userId,
      accountOrigin: 'cloud',
      name: user.name,
      email: user.email,
      passwordHash: user.passwordHash,
      role: user.role,
      isEmailVerified: user.isEmailVerified,
      status: user.status,
      authTokenVersion: user.authTokenVersion ?? 0
    });
    return { cached: true };
  }
}
