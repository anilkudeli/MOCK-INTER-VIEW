import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { ApiResponse } from '../utils/apiResponse.js';

export function errorHandler(logger) {
  return (error, req, res, _next) => {
    let status = error.statusCode || 500;
    let code = error.code || 'INTERNAL_ERROR';
    let details = error.details || [];

    if (error instanceof ZodError) {
      status = 400;
      code = 'VALIDATION_ERROR';
      details = error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message }));
    } else if (error instanceof mongoose.Error.ValidationError) {
      status = 400;
      code = 'MONGOOSE_VALIDATION_ERROR';
      details = Object.values(error.errors).map((item) => ({ path: item.path, message: item.message }));
    } else if (error instanceof mongoose.Error.CastError) {
      status = 400;
      code = 'CAST_ERROR';
      details = [{ path: error.path, message: 'Invalid identifier' }];
    } else if (error?.code === 11000) {
      status = 409;
      code = 'DUPLICATE_KEY';
      details = [{ path: Object.keys(error.keyPattern || {})[0] || '', message: 'Duplicate value' }];
    } else if (error?.name === 'JsonWebTokenError') {
      status = 401;
      code = 'INVALID_TOKEN';
      details = [];
    } else if (error?.name === 'TokenExpiredError') {
      status = 401;
      code = 'TOKEN_EXPIRED';
      details = [];
    } else if (error?.name === 'SyntaxError' && 'body' in error) {
      status = 400;
      code = 'MALFORMED_JSON';
      details = [];
    } else if (error?.name === 'MulterError') {
      status = 400;
      code = 'FILE_UPLOAD_ERROR';
      details = [{ message: error.message }];
    }

    if (status >= 500) {
      logger.error({ err: error, requestId: req.id, method: req.method, url: req.originalUrl }, 'Unhandled error');
    } else {
      logger.warn({ requestId: req.id, method: req.method, url: req.originalUrl, status, code }, 'Request error');
    }

    const isProduction = process.env.NODE_ENV === 'production';
    const message = status >= 500 && isProduction ? 'Internal server error' : (error.message || 'Internal server error');
    return ApiResponse.error(res, { status, message, code, details });
  };
}
