import type { AgeRange, CatalogItem, CountryNationality } from '../domain/models';

export function mapCatalogDocument(document: Record<string, unknown>, kind: string): CatalogItem | CountryNationality | AgeRange {
  const id = String(document.id_cliente_amigo ?? document._id ?? document.id ?? '');
  if (kind === 'paises') {
    return {
      id,
      descripcion: typeof document.descripcion === 'string' ? document.descripcion : '',
      activo: typeof document.activo === 'boolean' ? document.activo : false,
      restriccion_pais: Boolean(document.restriccion_pais),
      restriccion_nacionalidad: Boolean(document.restriccion_nacionalidad),
      restriccion_exclusion: (document.restriccion_exclusion as Record<string, unknown> | undefined) ?? {}
    };
  }
  if (kind === 'estatusCotizacion') {
    const compra = document.compra as Record<string, unknown> | undefined;
    return { id, descripcion: String(compra?.estatus_banca ?? ''), activo: true };
  }
  if (kind === 'identificaciones') {
    return { id, descripcion: typeof document.descripcion === 'string' ? document.descripcion : '', activo: Boolean(document.activo) };
  }
  if (kind === 'rangoEdadesCampanias') {
    return { id, descripcion: typeof document.descripcion === 'string' ? document.descripcion : '', activo: Boolean(document.activo), minimo: Number(document.minimo), maximo: Number(document.maximo) };
  }
  const { _id: ignoredId, id: ignoredPublicId, ...fields } = document;
  void ignoredId;
  void ignoredPublicId;
  return { id, ...fields } as CatalogItem;
}
