import { badRequest } from '../utils/httpError.js';

// Validates req[source] against a zod schema and replaces it with the parsed value,
// so controllers get defaults and coerced types for free.
export const validate = (schema, source = 'body') => (req, _res, next) => {
  const result = schema.safeParse(req[source]);
  if (!result.success) {
    const details = result.error.issues.map((i) => ({
      field: i.path.join('.') || source,
      message: i.message,
    }));
    return next(badRequest('Validation failed', details));
  }
  // req.query is read-only in Express 5, so parsed query values go on req.validatedQuery
  if (source === 'query') req.validatedQuery = result.data;
  else req[source] = result.data;
  next();
};
