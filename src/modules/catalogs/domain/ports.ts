import type { AgeRange, CatalogItem, CountryNationality, Currency, OperationContext } from './models';

export type CatalogKind =
  | 'paises'
  | 'estados'
  | 'divisas'
  | 'identificaciones'
  | 'estatusCotizacion'
  | 'tipoOperacion'
  | 'tipoCliente'
  | 'perfilClienteCampanias'
  | 'tipoLimiteCampanias'
  | 'tipoAcumuladoCampanias'
  | 'estatusCampanias'
  | 'rangoEdadesCampanias';

export interface CatalogRepository {
  find(kind: CatalogKind): Promise<readonly (CatalogItem | CountryNationality | AgeRange)[]>;
  findCurrency(id: string): Promise<Currency | undefined>;
  updateCurrencyStatus(id: string, activo: boolean): Promise<boolean>;
  createCurrency(currency: Currency, context: OperationContext): Promise<boolean>;
  compensateCurrency(id: string, context: OperationContext): Promise<boolean>;
}

export interface AuditPort {
  register(action: 'REGISTRAR', description: string, context: OperationContext): Promise<string>;
}

export interface ReferencePropagationPort {
  addCurrency(currency: Currency, context: OperationContext): Promise<{ matched: boolean; stage: string }>;
}

export type OperationStage = 'validation' | 'duplicate-check' | 'bitacora' | 'insert' | 'regions' | 'segments' | 'compensation' | 'failure';
export interface OperationJournal {
  record(context: OperationContext, stage: OperationStage, status: 'started' | 'completed' | 'failed', detail?: string): void;
}
