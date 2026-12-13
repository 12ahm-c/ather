export function sendSuccess(res, { status = 200, data = null, meta = null } = {}) {
  return res.status(status).json({
    success: true,
    data,
    error: null,
    meta,
  });
}

export function sendNoContent(res) {
  return res.status(204).send();
}

export function sendError(res, { status = 500, code = 'INTERNAL', message = 'Internal server error.', fields } = {}) {
  const errorPayload = {
    code,
    message,
  };
  if (fields && Object.keys(fields).length > 0) {
    errorPayload.fields = fields;
  }

  return res.status(status).json({
    success: false,
    data: null,
    error: errorPayload,
    meta: null,
  });
}
