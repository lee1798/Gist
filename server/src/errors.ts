import { ErrorRequestHandler } from 'express';
import { ZodType } from 'zod';

export class HttpError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

/** Checks input against a schema; the first problem becomes a 400 with a readable message. */
export function parse<T>(schema: ZodType<T>, data: unknown): T {
  const r = schema.safeParse(data);
  if (r.success) return r.data;
  const issue = r.error.issues[0];
  const where = issue.path.length ? `${issue.path.join('.')}: ` : '';
  throw new HttpError(400, 'invalid_request', `${where}${issue.message}`);
}

export function makeErrorHandler(log: (...a: unknown[]) => void): ErrorRequestHandler {
  return (err, _req, res, _next) => {
    if (err instanceof HttpError) {
      res.status(err.status).json({ error: { code: err.code, message: err.message } });
      return;
    }
    if (err && err.type === 'entity.parse.failed') {
      res.status(400).json({ error: { code: 'bad_json', message: 'The request body is not valid JSON.' } });
      return;
    }
    if (err && err.type === 'entity.too.large') {
      res.status(413).json({ error: { code: 'too_large', message: 'The request is too large.' } });
      return;
    }
    log('Unhandled error', err);
    res.status(500).json({ error: { code: 'internal', message: 'Something went wrong. Please try again.' } });
  };
}
