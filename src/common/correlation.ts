import type { Request, Response, NextFunction } from 'express';
import correlator from 'express-correlation-id';
import { randomUUID } from 'node:crypto';

type CorrelationMiddleware = (request: Request, response: Response, next: NextFunction) => void;
const createCorrelationMiddleware = correlator as unknown as (
  options: { readonly header: string }
) => CorrelationMiddleware;
const expressCorrelationMiddleware = createCorrelationMiddleware({ header: 'x-id-correlacion' });

export const correlationMiddleware = (request: Request, response: Response, next: NextFunction): void => {
  const correlationId = request.header('x-id-correlacion') || randomUUID();
  const requestId = request.header('x-id-solicitud') || correlationId;
  const traceId = request.header('x-id-traza') || requestId;
  if (!request.header('x-id-correlacion')) request.headers['x-id-correlacion'] = correlationId;
  if (!request.header('x-id-solicitud')) request.headers['x-id-solicitud'] = requestId;
  if (!request.header('x-id-traza')) request.headers['x-id-traza'] = traceId;
  response.setHeader('x-id-correlacion', correlationId);
  response.setHeader('x-id-solicitud', requestId);
  response.setHeader('x-id-traza', traceId);
  expressCorrelationMiddleware(request, response, next);
};
