import { equalForParity, normalizeForParity } from '../src/common/normalizer';

describe('Java/Nest parity normalizer', () => {
  it('ignores only documented non-deterministic fields', () => {
    expect(equalForParity({ folio: 'a', resultado: { id: 'USD' } }, { folio: 'b', resultado: { id: 'USD' } })).toBe(true);
    expect(equalForParity({ resultado: { id: 'USD' } }, { resultado: { id: 'MXN' } })).toBe(false);
  });
  it('preserves casing and functional properties', () => {
    expect(normalizeForParity({ TipoOperacion: [{ id: '410' }] })).toEqual({ TipoOperacion: [{ id: '410' }] });
  });
});
