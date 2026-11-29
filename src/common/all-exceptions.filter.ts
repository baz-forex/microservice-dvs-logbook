import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus } from '@nestjs/common';
import { HttpCustomException } from '@gs/errors';
import type { Request, Response } from 'express';
import { CatalogsError } from './errors';
import { response } from './response';
import { parseCorporateUnauthorizedError, sanitizePublicDetails } from './corporate-error';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const res = context.getResponse<Response>();
    const req = context.getRequest<Request>();
    const folio = req.header('x-correlation-id') || req.header('x-request-id');

    if (exception instanceof HttpCustomException) {
      const status = exception.getStatus();
      if (status === HttpStatus.UNAUTHORIZED) {
        const body = parseCorporateUnauthorizedError(exception.details);
        this.setErrorHeaders(res, body.codigo, body.mensaje, body.folio, body.info, body.detalle);
        res.status(HttpStatus.UNAUTHORIZED).json(body);
        return;
      }

      const details = this.safeDetails(exception.details, this.defaultDetails(status));
      const body = response(this.codeForStatus(status), undefined, details, folio);
      this.setErrorHeaders(res, body.codigo, body.mensaje, body.folio, body.info, details);
      res.status(status).json(body);
      return;
    }

    if (exception instanceof CatalogsError) {
      const details = this.safeDetails(exception.details, this.defaultDetails(exception.status));
      const body = response(exception.code, undefined, details, folio);
      this.setErrorHeaders(res, body.codigo, body.mensaje, body.folio, body.info, details);
      res.status(exception.status).json(body);
      return;
    }

    const status = exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    const details = exception instanceof HttpException && status === HttpStatus.BAD_REQUEST
      ? this.httpExceptionDetails(exception)
      : this.defaultDetails(status);
    const body = response(this.codeForStatus(status), undefined, details, folio);
    this.setErrorHeaders(res, body.codigo, body.mensaje, body.folio, body.info, details);
    res.status(status).json(body);
  }

  private codeForStatus(status: number): 'NO_AUTORIZADO' | 'NO_PERMITIDO' | 'PETICION_INCORRECTA' | 'SIN_RESULTADOS' | 'CONFLICTO' | 'SERVICIO_NO_DISPONIBLE' | 'ERROR_INTERNO' {
    if (status === HttpStatus.UNAUTHORIZED) return 'NO_AUTORIZADO';
    if (status === HttpStatus.FORBIDDEN) return 'NO_PERMITIDO';
    if (status === HttpStatus.BAD_REQUEST) return 'PETICION_INCORRECTA';
    if (status === HttpStatus.NOT_FOUND) return 'SIN_RESULTADOS';
    if (status === HttpStatus.CONFLICT) return 'CONFLICTO';
    if (status === HttpStatus.SERVICE_UNAVAILABLE) return 'SERVICIO_NO_DISPONIBLE';
    return 'ERROR_INTERNO';
  }

  private defaultDetails(status: number): string[] {
    if (status === HttpStatus.BAD_REQUEST) return ['El cuerpo de la petición no cumple las validaciones requeridas.'];
    if (status === HttpStatus.NOT_FOUND) return ['No existe informacion.'];
    if (status === HttpStatus.UNAUTHORIZED || status === HttpStatus.FORBIDDEN) return ['Acceso denegado.'];
    if (status === HttpStatus.CONFLICT) return ['El evento ya fue registrado.'];
    if (status === HttpStatus.SERVICE_UNAVAILABLE) return ['El servicio no está disponible.'];
    return ['Error no controlado.'];
  }

  private httpExceptionDetails(exception: HttpException): string[] {
    const payload = exception.getResponse();
    const message = typeof payload === 'object' && payload !== null && 'message' in payload
      ? payload.message
      : undefined;
    const details = Array.isArray(message) ? message : typeof message === 'string' ? [message] : [];
    return this.safeDetails(details, this.defaultDetails(HttpStatus.BAD_REQUEST));
  }

  private safeDetails(details: string | readonly string[] | undefined, fallback: string[]): string[] {
    return sanitizePublicDetails(details, fallback);
  }

  private setErrorHeaders(
    res: Response,
    code: string,
    message: string,
    folio: string,
    info?: string,
    details?: readonly string[]
  ): void {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    res.setHeader('x-codigo', code);
    res.setHeader('x-mensaje', message);
    res.setHeader('x-folio', folio);
    if (info) res.setHeader('x-info', info);
    if (details?.length) res.setHeader('x-detalle', details.join(','));
  }
}
