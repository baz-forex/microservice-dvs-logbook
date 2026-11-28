import { createCurrency, createInitialLimits, validateCurrencyInput } from '../src/modules/catalogs/domain/currency-factory';

describe('catalog domain invariants', () => {
  it('uppercases a new currency description and starts inactive', () => {
    const currency = createCurrency('eur', 'Euro', 'audit-1');
    expect(currency).toMatchObject({ id: 'eur', descripcion: 'EURO', activo: false });
    expect(currency.limites.every(item => item.activo === false)).toBe(true);
  });
  it('creates the four operational limits with zero amounts', () => {
    expect(createInitialLimits('EUR', 'audit-1')).toEqual(expect.arrayContaining([
      expect.objectContaining({ idTipoOperacion: '410', codigoDivisa: 'EUR', diario: expect.objectContaining({ cliente: 0 }) }),
      expect.objectContaining({ idTipoOperacion: '411' }),
      expect.objectContaining({ idTipoOperacion: '412' }),
      expect.objectContaining({ idTipoOperacion: '413' })
    ]));
  });
  it('validates identifiers and non-empty descriptions', () => {
    expect(validateCurrencyInput('', '')).toEqual(['id: Requerido', 'descripcion: Requerido no vacios']);
    expect(validateCurrencyInput('EUR', 'Euro')).toEqual([]);
  });
});
