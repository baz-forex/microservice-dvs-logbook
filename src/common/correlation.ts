import type { Request, Response, NextFunction } from "express";
import correlator from "express-correlation-id";
import { randomUUID } from "node:crypto";

type CorrelationMiddleware = (
  request: Request,
  response: Response,
  next: NextFunction,
) => void;
const createCorrelationMiddleware = correlator as unknown as (options: {
  readonly header: string;
}) => CorrelationMiddleware;
const expressCorrelationMiddleware = createCorrelationMiddleware({
  header: "x-id-correlacion",
});

export const correlationMiddleware = (
  request: Request,
  response: Response,
  next: NextFunction,
): void => {
  const correlationId = request.header("x-id-correlacion") || randomUUID();
  delete request.headers["x-id-solicitud"];
  delete request.headers["x-id-traza"];
  request.headers["x-id-correlacion"] = correlationId;
  response.setHeader("x-id-correlacion", correlationId);
  expressCorrelationMiddleware(request, response, next);
};
