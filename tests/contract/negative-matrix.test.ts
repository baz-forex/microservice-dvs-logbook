import { response } from '../../src/common/response';
import { parseCorporateUnauthorizedError } from '../../src/common/corporate-error';

describe('negative contract matrix primitives', () => {
  it('keeps authorization statuses distinct', () => {
    expect(response('NO_AUTORIZADO')).toMatchObject({ codigo: '401.Portal-Divisas.401' });
    expect(response('NO_PERMITIDO')).toMatchObject({ codigo: '403.Portal-Divisas.403' });
    expect(parseCorporateUnauthorizedError(['public detail'])).toMatchObject({
      codigo: '401.Portal-Divisas.401',
      detalle: ['public detail']
    });
  });
});
