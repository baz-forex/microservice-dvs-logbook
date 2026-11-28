export interface CatalogItem {
  id: string;
  descripcion?: string;
  activo?: boolean;
  [key: string]: unknown;
}

export interface CountryNationality extends CatalogItem {
  restriccion_pais?: boolean;
  restriccion_nacionalidad?: boolean;
  restriccion_exclusion?: Record<string, unknown>;
}

export interface AgeRange extends CatalogItem {
  minimo: number;
  maximo: number;
}

export interface LimitAmount {
  cliente: number;
  usuario: number;
  clienteExtranjero: number;
  usuarioExtranjero: number;
}

export interface CurrencyLimit {
  codigoDivisa: string;
  idTipoOperacion: string;
  diario: LimitAmount;
  mensual: LimitAmount;
  activo: boolean;
  idBitacoraAlta?: string;
}

export interface Currency extends CatalogItem {
  id: string;
  descripcion: string;
  activo: boolean;
  limites: CurrencyLimit[];
}

export interface OperationContext {
  correlationId: string;
  folio: string;
}
