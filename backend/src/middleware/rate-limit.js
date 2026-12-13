import rateLimit from 'express-rate-limit';
import { ErrorCodes } from '../shared/errors/app-error.js';
import { sendError } from '../shared/http/response.js';

export function createRateLimiter({ windowMs, max, logger }) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => {
      logger?.warn('http.rate_limited', {
        requestId: req.requestId,
        path: req.originalUrl?.split('?')[0] ?? req.path,
      });
      return sendError(res, {
        status: 429,
        code: ErrorCodes.RATE_LIMITED,
        message: 'Too many requests. Please try again later.',
      });
    },
  });
}
