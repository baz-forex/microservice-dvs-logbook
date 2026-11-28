import { mapCatalogDocument } from '../src/modules/catalogs/infrastructure/catalog.mapper';

describe('legacy document mappers', () => {
  it('maps identification id_cliente_amigo to the public id', () => {
    expect(mapCatalogDocument({ _id: 'internal', id_cliente_amigo: 'INE', descripcion: 'INE', activo: true }, 'identificaciones'))
      .toEqual({ id: 'INE', descripcion: 'INE', activo: true });
  });
  it('maps quote status from compra.estatus_banca', () => {
    expect(mapCatalogDocument({ _id: 'q', compra: { estatus_banca: 'PENDIENTE' } }, 'estatusCotizacion'))
      .toEqual({ id: 'q', descripcion: 'PENDIENTE', activo: true });
  });
  it('preserves campaign age ranges', () => {
    expect(mapCatalogDocument({ _id: '1', minimo: 18, maximo: 65 }, 'rangoEdadesCampanias'))
      .toMatchObject({ id: '1', minimo: 18, maximo: 65 });
  });
});
