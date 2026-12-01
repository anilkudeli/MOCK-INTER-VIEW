import { UnauthorizedError } from '../utils/appError.js';

export function createAuthenticate(tokenService, repository, modeManager = null) {
  return async (req, res, next) => {
    try {
      const header = req.get('authorization');
      if (!header?.startsWith('Bearer ')) throw new UnauthorizedError('Authentication required');
      let payload;
      try { payload = tokenService.verifyAccess(header.slice(7)); } catch { throw new UnauthorizedError('Invalid or expired token'); }
      if (modeManager && payload.store !== (modeManager.mode() === 'offline' ? 'local' : 'cloud')) {
        throw new UnauthorizedError('Token belongs to a different operating mode');
      }
      const user = await repository.findUserById(payload.sub);
      if (!user || user.status !== 'active') throw new UnauthorizedError('Account is unavailable');
      if (Number(payload.tokenVersion ?? 0) !== Number(user.authTokenVersion ?? 0)) throw new UnauthorizedError('Token has been revoked');
      req.user = { id: String(user._id), role: user.role, email: user.email, name: user.name };
      next();
    } catch (error) {
      next(error?.name?.includes('Token') ? new UnauthorizedError('Invalid or expired token') : error);
    }
  };
}
