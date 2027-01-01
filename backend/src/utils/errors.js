export class AppError extends Error {
  constructor(message, statusCode) {
    super(message);
    this.statusCode = statusCode;
    this.name = this.constructor.name;
  }
}

export class ValidationAppError extends AppError {
  constructor(message) { super(message, 422); }
}

export class NotFoundError extends AppError {
  constructor(message = 'Resource not found.') { super(message, 404); }
}

export class ForbiddenError extends AppError {
  constructor(message = 'You do not have permission to do that.') { super(message, 403); }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Authentication required.') { super(message, 401); }
}

export class ConflictError extends AppError {
  constructor(message = 'This conflicts with existing data.') { super(message, 409); }
}

export class ExternalProviderError extends AppError {
  constructor(message = 'An external service failed.') { super(message, 502); }
}

export class NotImplementedError extends AppError {
  constructor(message = 'This feature is not available yet.') { super(message, 501); }
}
