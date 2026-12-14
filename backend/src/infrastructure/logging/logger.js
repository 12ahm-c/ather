const SENSITIVE_KEY_PATTERN =
  /pass(word)?|hash|secret|token|credential|authorization|cookie|api[-_]?key|mongodb_uri|prompt|rawresponse|rawpayload/i;

function sanitizeString(value) {
  if (/^Bearer\s+/i.test(value)) {
    return 'Bearer [REDACTED]';
  }
  return value
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer [REDACTED]')
    .replace(/\bgsk_[A-Za-z0-9_-]{8,}\b/g, 'gsk_[REDACTED]')
    .replace(/\b(xai|sk)-[A-Za-z0-9_-]{8,}\b/g, '$1-[REDACTED]');
}

export function redactValue(value, depth = 0) {
  if (depth > 6) {
    return '[TRUNCATED]';
  }
  if (value === null || value === undefined) {
    return value;
  }
  if (typeof value === 'string') {
    return sanitizeString(value);
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactValue(item, depth + 1));
  }
  if (typeof value === 'object') {
    const safeObj = {};
    for (const [key, val] of Object.entries(value)) {
      if (SENSITIVE_KEY_PATTERN.test(key)) {
        safeObj[key] = '[REDACTED]';
      } else {
        safeObj[key] = redactValue(val, depth + 1);
      }
    }
    return safeObj;
  }
  return value;
}

export function createLogger({ silent = false, sink } = {}) {
  const emit = (level, event, meta = {}) => {
    if (silent) {
      return;
    }
    const entry = {
      timestamp: new Date().toISOString(),
      level,
      event,
      ...redactValue(meta),
    };
    if (sink) {
      sink(entry);
      return;
    }
    const serialized = JSON.stringify(entry);
    if (level === 'error') {
      console.error(serialized);
    } else if (level === 'warn') {
      console.warn(serialized);
    } else {
      console.log(serialized);
    }
  };

  return {
    info: (event, meta) => emit('info', event, meta),
    warn: (event, meta) => emit('warn', event, meta),
    error: (event, meta) => emit('error', event, meta),
  };
}
