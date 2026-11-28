import { CatalogsError } from '../../src/common/errors';
import { response } from '../../src/common/response';
import { parseCorporateUnauthorizedError } from '../../src/common/corporate-error';

describe('negative contract matrix primitives', () => {
  it('keeps authorization statuses distinct', () => {
    expect(response('NO_AUTORIZADO')).toMatchObject({ codigo: '401.Portal-Divisas.401' });
    expect(response('NO_PERMITIDO')).toMatchObject({ codigo: '403.Portal-Divisas.403' });
    expect(parseCorporateUnauthorizedError(['public detail'])).toMatchObject({
      codigo: '401.Portal-Divisas-Configuraciones-Catalogos.401401',
      detalle: ['public detail']
    });
  });
  it('represents dependency failures as internal errors', () => {
    expect(new CatalogsError(500, 'ERROR_INTERNO', 'error').status).toBe(500);
  });
});
