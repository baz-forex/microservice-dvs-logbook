import type { Request, Response, NextFunction } from 'express';
import correlator from 'express-correlation-id';
import { randomUUID } from 'node:crypto';

const expressCorrelationMiddleware = correlator();

export const correlationMiddleware = (request: Request, response: Response, next: NextFunction): void => {
  const value = request.header('x-id-correlacion') || randomUUID();
  if (!request.header('x-id-correlacion')) request.headers['x-id-correlacion'] = value;
  if (!request.header('x-request-id')) request.headers['x-request-id'] = value;
  response.setHeader('x-id-correlacion', value);
  response.setHeader('x-request-id', value);
  expressCorrelationMiddleware(request, response, next);
};
