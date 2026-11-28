import { Injectable } from '@nestjs/common';
import type { CatalogItem, CountryNationality, AgeRange, Currency, OperationContext } from '../domain/models';
import type { CatalogKind, CatalogRepository, AuditPort, ReferencePropagationPort, OperationJournal, OperationStage } from '../domain/ports';

const initial: Record<CatalogKind, (CatalogItem | CountryNationality | AgeRange)[]> = {
  paises: [], estados: [], divisas: [], identificaciones: [], estatusCotizacion: [], tipoOperacion: [], tipoCliente: [],
  perfilClienteCampanias: [], tipoLimiteCampanias: [], tipoAcumuladoCampanias: [], estatusCampanias: [], rangoEdadesCampanias: []
};

@Injectable()
export class InMemoryCatalogRepository implements CatalogRepository {
  private readonly data: Record<CatalogKind, (CatalogItem | CountryNationality | AgeRange)[]> = structuredClone(initial);
  private readonly currencies = new Map<string, Currency>();
  async find(kind: CatalogKind): Promise<readonly (CatalogItem | CountryNationality | AgeRange)[]> {
    if (kind === 'divisas') return [...this.currencies.values()].filter(item => item.id !== 'OLP').sort((a, b) => a.id.localeCompare(b.id));
    return [...this.data[kind]];
  }
  async findCurrency(id: string): Promise<Currency | undefined> { return this.currencies.get(id); }
  async updateCurrencyStatus(id: string, activo: boolean): Promise<boolean> {
    const currency = this.currencies.get(id);
    if (!currency) return false;
    currency.activo = activo;
    return true;
  }
  async createCurrency(currency: Currency, _context: OperationContext): Promise<boolean> {
    if (this.currencies.has(currency.id)) return false;
    this.currencies.set(currency.id, currency);
    return true;
  }
  async compensateCurrency(id: string, _context: OperationContext): Promise<boolean> { return this.currencies.delete(id); }
}

@Injectable()
export class NoopAuditAdapter implements AuditPort {
  async register(_action: 'REGISTRAR', _description: string, _context: OperationContext): Promise<string> { return `synthetic-${Date.now()}`; }
}

@Injectable()
export class NoopRegionsAdapter implements ReferencePropagationPort {
  async addCurrency(_currency: Currency, _context: OperationContext): Promise<{ matched: boolean; stage: string }> { return { matched: true, stage: 'regions' }; }
}

@Injectable()
export class NoopSegmentsAdapter implements ReferencePropagationPort {
  async addCurrency(_currency: Currency, _context: OperationContext): Promise<{ matched: boolean; stage: string }> { return { matched: true, stage: 'segments' }; }
}

@Injectable()
export class InMemoryOperationJournal implements OperationJournal {
  readonly records: Array<{ context: OperationContext; stage: OperationStage; status: 'started' | 'completed' | 'failed'; detail?: string }> = [];
  record(context: OperationContext, stage: OperationStage, status: 'started' | 'completed' | 'failed', detail?: string): void {
    this.records.push({ context, stage, status, ...(detail ? { detail } : {}) });
  }
}
