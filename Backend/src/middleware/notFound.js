import { NotFoundError } from '../utils/appError.js';

export function notFound(req, res, next) {
  next(new NotFoundError(`Route ${req.method} ${req.originalUrl} not found`));
}
