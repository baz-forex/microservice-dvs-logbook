import {
  CallHandler,
  ExecutionContext,
  Inject,
  Injectable,
  NestInterceptor,
} from "@nestjs/common";
import type { Request } from "express";
import { Observable, tap } from "rxjs";
import { MetricsSink } from "./metrics";

@Injectable()
export class MetricsInterceptor implements NestInterceptor {
  constructor(@Inject(MetricsSink) private readonly metrics: MetricsSink) {}
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const started = performance.now();
    const request = context.switchToHttp().getRequest<Request>();
    const res = context.switchToHttp().getResponse<{ statusCode: number }>();
    const metric = (outcome: "success" | "error" | "timeout") => {
      const value = {
        operation: `${request.method} ${request.route?.path || request.path}`,
        status: res.statusCode,
        durationMs: performance.now() - started,
        outcome,
      } as Parameters<MetricsSink["record"]>[0];
      const requestId = request.header("x-id-solicitud");
      const correlationId = request.header("x-id-correlacion");
      const traceId = request.header("x-id-traza");
      if (requestId) value.requestId = requestId;
      if (correlationId) value.idCorrelacion = correlationId;
      if (traceId) value.traceId = traceId;
      this.metrics.record(value);
    };
    return next
      .handle()
      .pipe(
        tap({
          next: () => metric(res.statusCode >= 500 ? "error" : "success"),
          error: () => metric(res.statusCode === 504 ? "timeout" : "error"),
        }),
      );
  }
}
