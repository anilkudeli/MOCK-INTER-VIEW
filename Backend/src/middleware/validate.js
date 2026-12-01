import { ZodError } from 'zod';
import { BadRequestError } from '../utils/appError.js';

export function validate(schema, source = 'body') {
  return (req, res, next) => {
    try {
      const input = source === 'body' ? req.body : source === 'query' ? req.query : req.params;
      const parsed = schema.parse(input);
      if (source === 'body') req.body = parsed;
      if (source === 'query') req.validatedQuery = parsed;
      if (source === 'params') req.params = parsed;
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        const details = error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message }));
        return next(new BadRequestError('Validation failed', details));
      }
      next(error);
    }
  };
}
