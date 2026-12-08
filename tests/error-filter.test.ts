import { ForbiddenException, InternalServerErrorException, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { HttpCustomException, UnauthorizedCustomException } from '@gs/errors';
import { FailedProxyAuthException } from '@gs/proxy';
import { HttpExceptionFilter } from '../src/common/http-exception.filter';

function hostFor(exception: unknown) {
  const response = {
    setHeader: vi.fn(),
    status: vi.fn().mockReturnThis(),
    json: vi.fn()
  };
  const request = { header: vi.fn().mockReturnValue('synthetic-correlation') };
  const host = {
    switchToHttp: () => ({
      getResponse: () => response,
      getRequest: () => request
    })
  };

  new HttpExceptionFilter().catch(exception, host as never);
  return response;
}

describe('Portal-Divisas exception boundary', () => {
  it.each([
    [new UnauthorizedException(), 401, '401.Portal-Divisas-Configuraciones-Bitacora.401401'],
    [new ForbiddenException(), 403, '403.Portal-Divisas-Configuraciones-Bitacora.403403'],
    [new NotFoundException(), 404, '404.Portal-Divisas-Configuraciones-Bitacora.404404']
  ])('preserves HTTP %s and the corresponding contract code', (exception, status, code) => {
    const response = hostFor(exception);

    expect(response.status).toHaveBeenCalledWith(status);
    expect(response.json).toHaveBeenCalledWith(expect.objectContaining({ codigo: code }));
  });

  it('keeps translated validation details while exposing the public message', () => {
    const exception = new HttpCustomException(
      'Petición no válida.',
      '400',
      400,
      undefined,
      undefined,
      ['activo: must be a boolean', 'unexpected: property unexpected should not exist']
    );
    const response = hostFor(exception);

    expect(response.json).toHaveBeenCalledWith(expect.objectContaining({
      codigo: '400.Portal-Divisas-Configuraciones-Bitacora.400400',
      mensaje: 'Petición no válida.',
      detalle: ['activo: must be a boolean', 'unexpected: property unexpected should not exist']
    }));
  });

  it('uses the corporate envelope for a custom 401 and preserves its public detail', () => {
    const exception = new HttpCustomException(
      'Ocurrió un error al consultar las llaves.',
      'UNAUTHORIZED',
      401,
      undefined,
      undefined,
      'Ocurrió un error al consultar las llaves.'
    );
    const response = hostFor(exception);
    const body = response.json.mock.calls[0]![0] as {
      codigo: string;
      mensaje: string;
      folio: string;
      info: string;
      detalle: string[];
    };

    expect(response.status).toHaveBeenCalledWith(401);
    expect(body).toMatchObject({
      codigo: '401.Portal-Divisas-Configuraciones-Bitacora.401401',
      mensaje: 'No estás autorizado, favor de validar.',
      info: 'https://baz-developer.bancoazteca.com.mx/info#401.Portal-Divisas-Configuraciones-Bitacora.401401',
      detalle: ['Ocurrió un error al consultar las llaves.']
    });
    expect(body.folio).toMatch(/^[a-f0-9]{24}$/);
    expect(response.setHeader).toHaveBeenCalledWith('x-codigo', body.codigo);
    expect(response.setHeader).toHaveBeenCalledWith('x-mensaje', body.mensaje);
    expect(response.setHeader).toHaveBeenCalledWith('x-folio', body.folio);
    expect(response.setHeader).toHaveBeenCalledWith('x-info', body.info);
    expect(response.setHeader).toHaveBeenCalledWith('x-detalle', body.detalle[0]);
  });

  it('converts an array of safe details and rejects sensitive values', () => {
    const exception = new HttpCustomException(
      'Unauthorized',
      'UNAUTHORIZED',
      401,
      undefined,
      undefined,
      ['El x-id-acceso está expirado o no es válido, favor de solicitar uno nuevo', 'token=do-not-publish']
    );
    const response = hostFor(exception);

    expect(response.json).toHaveBeenCalledWith(expect.objectContaining({
      detalle: ['El x-id-acceso está expirado o no es válido, favor de solicitar uno nuevo']
    }));
    expect(response.setHeader).not.toHaveBeenCalledWith('x-detalle', expect.stringContaining('do-not-publish'));
  });

  it.each([
    [new FailedProxyAuthException(), 'Hubo un error al autenticarse en el Proxy. Intente mas tarde'],
    [new UnauthorizedCustomException('El x-id-acceso está expirado o no es válido, favor de solicitar uno nuevo'), 'El x-id-acceso está expirado o no es válido, favor de solicitar uno nuevo'],
    [new UnauthorizedCustomException('Ocurrió un error al consultar las llaves.'), 'Ocurrió un error al consultar las llaves.']
  ])('publishes the original corporate detail: %s', (exception, detail) => {
    const response = hostFor(exception);

    expect(response.status).toHaveBeenCalledWith(401);
    expect(response.json).toHaveBeenCalledWith(expect.objectContaining({
      codigo: '401.Portal-Divisas-Configuraciones-Bitacora.401401',
      detalle: [detail]
    }));
    expect(response.setHeader).toHaveBeenCalledWith('x-detalle', detail);
  });

  it('sanitizes unhandled errors and does not expose implementation or secret details', () => {
    const response = hostFor(new InternalServerErrorException('database token secret'));

    expect(response.status).toHaveBeenCalledWith(500);
    expect(response.json).toHaveBeenCalledWith(expect.objectContaining({
      codigo: '500.Portal-Divisas-Configuraciones-Bitacora.500500',
      detalle: ['Error no controlado.']
    }));
  });
});
