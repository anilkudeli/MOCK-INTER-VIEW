import { ForbiddenError } from '../utils/appError.js';

export function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user) return next(new ForbiddenError('Forbidden'));
    if (roles.length && !roles.includes(req.user.role)) return next(new ForbiddenError('Insufficient role'));
    next();
  };
}
