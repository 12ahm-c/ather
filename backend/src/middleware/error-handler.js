import { AppError, ErrorCodes } from '../shared/errors/app-error.js';
import { sendError } from '../shared/http/response.js';

export function notFoundHandler(_req, res) {
  return sendError(res, {
    status: 404,
    code: ErrorCodes.NOT_FOUND,
    message: 'Route not found.',
  });
}

const DATABASE_UNAVAILABLE_ERROR_NAMES = new Set([
  'MongoNetworkError',
  'MongoServerSelectionError',
  'MongoNotConnectedError',
  'MongooseServerSelectionError',
  'MongoTimeoutError',
]);

export function errorHandler(logger) {
  return (err, req, res, _next) => {
    // Handle malformed JSON bodies from express.json()
    if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
      return sendError(res, {
        status: 400,
        code: ErrorCodes.VALIDATION_ERROR,
        message: 'Malformed JSON request body.',
      });
    }

    // Handle database connectivity/outage errors safely as 503 Service Unavailable (docs/api-contract.md §1.4)
    if (DATABASE_UNAVAILABLE_ERROR_NAMES.has(err?.name)) {
      logger?.error('db.unavailable_error', {
        requestId: req.requestId,
        errorName: err.name,
        userId: req.user?.id ?? null,
      });
      return sendError(res, {
        status: 503,
        code: ErrorCodes.INTERNAL,
        message: 'Required database dependency is temporarily unavailable. Please try again later.',
      });
    }

    // Handle MongoDB duplicate key errors safely
    if (err?.code === 11000 && err?.keyPattern?.email) {
      return sendError(res, {
        status: 409,
        code: ErrorCodes.DUPLICATE_EMAIL,
        message: 'An account with this email already exists.',
      });
    }

    if (err instanceof AppError) {
      if (err.status >= 500) {
        logger?.error('http.error', {
          requestId: req.requestId,
          code: err.code,
          status: err.status,
          userId: req.user?.id ?? null,
        });
      } else if (err.status === 401 || err.status === 429) {
        logger?.warn('http.security', {
          requestId: req.requestId,
          code: err.code,
          status: err.status,
          path: req.originalUrl?.split('?')[0] ?? req.path,
        });
      }

      return sendError(res, {
        status: err.status,
        code: err.code,
        message: err.message,
        fields: err.fields,
      });
    }

    logger?.error('http.unhandled_error', {
      requestId: req.requestId,
      errorName: err?.name ?? 'Error',
      userId: req.user?.id ?? null,
    });

    return sendError(res, {
      status: 500,
      code: ErrorCodes.INTERNAL,
      message: 'An unexpected error occurred.',
    });
  };
}
