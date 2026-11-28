import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import correlator from 'express-correlation-id';
import type { Request } from 'express';
import { randomUUID } from 'node:crypto';
import { map, Observable } from 'rxjs';
import { response, type ApiResponse } from './response';

@Injectable()
export class ResponseInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<Request>();
    const correlationId = request.header('x-correlation-id')
      || request.header('x-request-id')
      || correlator.getId()
      || randomUUID();

    return next.handle().pipe(
      map((data: unknown) => {
        if (this.isApiResponse(data)) return data;
        return response('OK', data === undefined ? undefined : data, undefined, correlationId);
      })
    );
  }

  private isApiResponse(data: unknown): data is ApiResponse {
    if (typeof data !== 'object' || data === null) return false;
    const value = data as Partial<ApiResponse>;
    return typeof value.codigo === 'string'
      && typeof value.mensaje === 'string'
      && typeof value.folio === 'string';
  }
}
