import { authRequiredError, credentialInvalidError } from '../shared/errors/app-error.js';

export function createAuthenticateMiddleware(authService) {
  return async (req, _res, next) => {
    try {
      const authHeader = req.header('authorization');
      if (!authHeader) {
        return next(authRequiredError());
      }

      const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
      if (!match || !match[1]) {
        return next(credentialInvalidError());
      }

      const token = match[1].trim();
      const { user, sessionId } = await authService.verifyCredential(token);
      req.user = user;
      req.authSessionId = sessionId;
      return next();
    } catch (error) {
      return next(error);
    }
  };
}
