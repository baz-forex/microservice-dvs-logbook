import type { Request, Response, NextFunction } from 'express';
import correlator from 'express-correlation-id';
import { randomUUID } from 'node:crypto';

type CorrelationMiddleware = (request: Request, response: Response, next: NextFunction) => void;
const createCorrelationMiddleware = correlator as unknown as (
  options: { readonly header: string }
) => CorrelationMiddleware;
const expressCorrelationMiddleware = createCorrelationMiddleware({ header: 'x-id-correlacion' });

export const correlationMiddleware = (request: Request, response: Response, next: NextFunction): void => {
  const value = request.header('x-id-correlacion') || randomUUID();
  if (!request.header('x-id-correlacion')) request.headers['x-id-correlacion'] = value;
  if (!request.header('x-request-id')) request.headers['x-request-id'] = value;
  response.setHeader('x-id-correlacion', value);
  response.setHeader('x-request-id', value);
  expressCorrelationMiddleware(request, response, next);
};
