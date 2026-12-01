export class AppError extends Error {
  constructor(message, statusCode = 500, code = 'INTERNAL_ERROR', details = []) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true;
  }
}

export class BadRequestError extends AppError {
  constructor(message = 'Bad request', details = []) { super(message, 400, 'BAD_REQUEST', details); }
}
export class UnauthorizedError extends AppError {
  constructor(message = 'Unauthorized', details = []) { super(message, 401, 'UNAUTHORIZED', details); }
}
export class ForbiddenError extends AppError {
  constructor(message = 'Forbidden', details = []) { super(message, 403, 'FORBIDDEN', details); }
}
export class NotFoundError extends AppError {
  constructor(message = 'Not found', details = []) { super(message, 404, 'NOT_FOUND', details); }
}
export class ConflictError extends AppError {
  constructor(message = 'Conflict', details = []) { super(message, 409, 'CONFLICT', details); }
}
export class TooManyRequestsError extends AppError {
  constructor(message = 'Too many requests', details = []) { super(message, 429, 'TOO_MANY_REQUESTS', details); }
}
export class InvalidStateError extends AppError {
  constructor(message = 'Invalid state transition', details = []) { super(message, 409, 'INVALID_STATE', details); }
}
