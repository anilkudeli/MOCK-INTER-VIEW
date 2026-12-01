import { ForbiddenError } from '../utils/appError.js';

export function ownership(getOwnerId) {
  return (req, res, next) => {
    Promise.resolve(getOwnerId(req)).then((ownerId) => {
      if (!ownerId || String(ownerId) !== req.user?.id) throw new ForbiddenError('You do not own this resource');
      next();
    }).catch(next);
  };
}
