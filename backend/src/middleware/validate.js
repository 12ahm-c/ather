import { validationError } from '../shared/errors/app-error.js';

function mapZodIssuesToFields(issues) {
  const fields = {};
  for (const issue of issues) {
    if (issue.code === 'unrecognized_keys' && Array.isArray(issue.keys)) {
      for (const key of issue.keys) {
        fields[key] = 'Unknown field is not allowed.';
      }
      continue;
    }
    const fieldName = issue.path.length > 0 ? issue.path.join('.') : '_body';
    if (!fields[fieldName]) {
      fields[fieldName] = issue.message;
    }
  }
  return fields;
}

export function validateRequest({ body, query, params } = {}) {
  return (req, _res, next) => {
    const fields = {};

    if (params) {
      const parsed = params.safeParse(req.params);
      if (!parsed.success) {
        Object.assign(fields, mapZodIssuesToFields(parsed.error.issues));
      } else {
        req.validatedParams = parsed.data;
      }
    }

    if (query) {
      const parsed = query.safeParse(req.query);
      if (!parsed.success) {
        Object.assign(fields, mapZodIssuesToFields(parsed.error.issues));
      } else {
        req.validatedQuery = parsed.data;
      }
    }

    if (body) {
      const parsed = body.safeParse(req.body ?? {});
      if (!parsed.success) {
        Object.assign(fields, mapZodIssuesToFields(parsed.error.issues));
      } else {
        req.validatedBody = parsed.data;
      }
    }

    if (Object.keys(fields).length > 0) {
      return next(validationError(fields));
    }

    return next();
  };
}
