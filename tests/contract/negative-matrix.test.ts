import { response } from '../../src/common/response';
import { parseCorporateUnauthorizedError } from '../../src/common/corporate-error';

describe('negative contract matrix primitives', () => {
  it('keeps authorization statuses distinct', () => {
    expect(response('NO_AUTORIZADO')).toMatchObject({
      codigo: '401.Portal-Divisas-Configuraciones-Bitacora.401401',
      info: 'https://baz-developer.bancoazteca.com.mx/info#401.Portal-Divisas-Configuraciones-Bitacora.401401'
    });
    expect(response('NO_PERMITIDO')).toMatchObject({
      codigo: '403.Portal-Divisas-Configuraciones-Bitacora.403403'
    });
    expect(parseCorporateUnauthorizedError(['public detail'])).toMatchObject({
      codigo: '401.Portal-Divisas-Configuraciones-Bitacora.401401',
      detalle: ['public detail']
    });
  });

  it.each([
    ['PETICION_INCORRECTA', 400],
    ['SIN_RESULTADOS', 404],
    ['CONFLICTO', 409],
    ['ERROR_INTERNO', 500],
    ['SERVICIO_NO_DISPONIBLE', 503]
  ] as const)('uses the duplicated status code for %s', (errorCode, status) => {
    const value = response(errorCode);
    const code = `${status}.Portal-Divisas-Configuraciones-Bitacora.${status}${status}`;

    expect(value).toMatchObject({
      codigo: code,
      info: `https://baz-developer.bancoazteca.com.mx/info#${code}`
    });
    expect(value).not.toHaveProperty('detalles');
  });
});
