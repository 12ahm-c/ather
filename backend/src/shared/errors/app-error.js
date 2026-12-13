export const ErrorCodes = Object.freeze({
  AUTH_REQUIRED: 'AUTH_REQUIRED',
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
  CREDENTIAL_INVALID: 'CREDENTIAL_INVALID',
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  NOT_FOUND: 'NOT_FOUND',
  DUPLICATE_EMAIL: 'DUPLICATE_EMAIL',
  INVALID_STATE: 'INVALID_STATE',
  DUPLICATE_RUN_REQUEST: 'DUPLICATE_RUN_REQUEST',
  RUN_NOT_COMPLETE: 'RUN_NOT_COMPLETE',
  RUN_CONFIGURATION_INCOMPLETE: 'RUN_CONFIGURATION_INCOMPLETE',
  AI_PROVIDER_ERROR: 'AI_PROVIDER_ERROR',
  AI_PROVIDER_UNAVAILABLE: 'AI_PROVIDER_UNAVAILABLE',
  AI_PROVIDER_TIMEOUT: 'AI_PROVIDER_TIMEOUT',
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

export function duplicateRunRequestError(
  message = 'An active run already exists for this experiment.'
) {
  return new AppError({
    status: 409,
    code: ErrorCodes.DUPLICATE_RUN_REQUEST,
    message,
  });
}

export function runConfigurationIncompleteError(
  fields,
  message = 'Experiment is missing required configuration to start a run.'
) {
  return new AppError({
    status: 422,
    code: ErrorCodes.RUN_CONFIGURATION_INCOMPLETE,
    message,
    fields,
  });
}

export function rateLimitedError(message = 'Too many requests. Please try again later.') {
  return new AppError({
    status: 429,
    code: ErrorCodes.RATE_LIMITED,
    message,
  });
}

export function runNotCompleteError(
  message = 'Run results are not available until all required stages have completed.'
) {
  return new AppError({
    status: 409,
    code: ErrorCodes.RUN_NOT_COMPLETE,
    message,
  });
}

export function aiProviderError(
  message = 'The AI provider returned an invalid or unusable response.'
) {
  return new AppError({
    status: 502,
    code: ErrorCodes.AI_PROVIDER_ERROR,
    message,
  });
}

export function aiProviderUnavailableError(
  message = 'The AI provider is currently unavailable. Please retry later.'
) {
  return new AppError({
    status: 503,
    code: ErrorCodes.AI_PROVIDER_UNAVAILABLE,
    message,
  });
}

export function aiProviderTimeoutError(
  message = 'The AI provider request timed out. Completed progress has been saved for retry.'
) {
  return new AppError({
    status: 504,
    code: ErrorCodes.AI_PROVIDER_TIMEOUT,
    message,
  });
}

const SAFE_ERROR_SUMMARIES = Object.freeze({
  [ErrorCodes.AI_PROVIDER_TIMEOUT]:
    'The AI simulation request timed out. Completed work has been saved; you can retry this run.',
  [ErrorCodes.AI_PROVIDER_UNAVAILABLE]:
    'The AI provider is temporarily unavailable. Completed work has been saved; please retry shortly.',
  [ErrorCodes.AI_PROVIDER_ERROR]:
    'The AI provider returned an invalid structured response. Completed work has been saved; you can retry this run.',
  [ErrorCodes.RATE_LIMITED]:
    'AI provider usage limit was reached. Completed work has been saved; please wait before retrying.',
  [ErrorCodes.INTERNAL]:
    'An internal processing error interrupted the run. Completed work has been saved; you can retry this run.',
});

export function toSafeRunFailure(error) {
  if (error instanceof AppError && SAFE_ERROR_SUMMARIES[error.code]) {
    return {
      code: error.code,
      message: SAFE_ERROR_SUMMARIES[error.code],
    };
  }
  return {
    code: ErrorCodes.INTERNAL,
    message: SAFE_ERROR_SUMMARIES[ErrorCodes.INTERNAL],
  };
}
