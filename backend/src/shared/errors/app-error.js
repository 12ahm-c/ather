export const ErrorCodes = Object.freeze({
  AUTH_REQUIRED: 'AUTH_REQUIRED',
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
  CREDENTIAL_INVALID: 'CREDENTIAL_INVALID',
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  NOT_FOUND: 'NOT_FOUND',
  DUPLICATE_EMAIL: 'DUPLICATE_EMAIL',
  INVALID_STATE: 'INVALID_STATE',
  RATE_LIMITED: 'RATE_LIMITED',
  INTERNAL: 'INTERNAL',
});

export class AppError extends Error {
  constructor({ status = 500, code = ErrorCodes.INTERNAL, message = 'Internal server error.', fields }) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    if (fields && Object.keys(fields).length > 0) {
      this.fields = fields;
    }
  }
}

export function validationError(fields, message = 'The request is invalid.') {
  return new AppError({
    status: 400,
    code: ErrorCodes.VALIDATION_ERROR,
    message,
    fields,
  });
}

export function authRequiredError(message = 'Authentication is required.') {
  return new AppError({
    status: 401,
    code: ErrorCodes.AUTH_REQUIRED,
    message,
  });
}

export function invalidCredentialsError(message = 'Invalid email or password.') {
  return new AppError({
    status: 401,
    code: ErrorCodes.INVALID_CREDENTIALS,
    message,
  });
}

export function credentialInvalidError(message = 'Credential is invalid or revoked.') {
  return new AppError({
    status: 401,
    code: ErrorCodes.CREDENTIAL_INVALID,
    message,
  });
}

export function notFoundError(message = 'Resource not found.') {
  return new AppError({
    status: 404,
    code: ErrorCodes.NOT_FOUND,
    message,
  });
}

export function duplicateEmailError(message = 'An account with this email already exists.') {
  return new AppError({
    status: 409,
    code: ErrorCodes.DUPLICATE_EMAIL,
    message,
  });
}

export function invalidStateError(message = 'Operation is not allowed in the current state.') {
  return new AppError({
    status: 409,
    code: ErrorCodes.INVALID_STATE,
    message,
  });
}

export function rateLimitedError(message = 'Too many requests. Please try again later.') {
  return new AppError({
    status: 429,
    code: ErrorCodes.RATE_LIMITED,
    message,
  });
}
