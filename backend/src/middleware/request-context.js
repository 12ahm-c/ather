import crypto from 'node:crypto';

export function requestContextMiddleware(logger) {
  return (req, res, next) => {
    const requestId = req.header('x-request-id') || crypto.randomUUID();
    req.requestId = requestId;
    res.setHeader('x-request-id', requestId);

    const startTime = Date.now();
    res.on('finish', () => {
      logger?.info('http.request', {
        requestId,
        method: req.method,
        path: req.originalUrl?.split('?')[0] ?? req.path,
        status: res.statusCode,
        durationMs: Date.now() - startTime,
        userId: req.user?.id ?? null,
      });
    });

    next();
  };
}
