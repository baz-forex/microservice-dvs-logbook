import { Injectable } from '@nestjs/common';
import type { Connection } from 'mongoose';
import type { Currency, OperationContext } from '../domain/models';
import type { CatalogKind, CatalogRepository } from '../domain/ports';
import {
  CatalogPersistenceOperations,
  type CatalogCollection,
} from './catalog.persistence';

const keyMap: Record<CatalogKind, string> = {
  paises: 'catNacionalidades',
  estados: 'catEstados',
  divisas: 'catMonedas',
  identificaciones: 'catIdentificaciones',
  estatusCotizacion: 'catEstatusCotizacion',
  tipoOperacion: 'catTipoOperacion',
  tipoCliente: 'catTipoCliente',
  perfilClienteCampanias: 'catPerfilClienteCampanias',
  tipoLimiteCampanias: 'catTipoLimiteCampanias',
  tipoAcumuladoCampanias: 'catTipoAcumuladoCampanias',
  estatusCampanias: 'catEstatusCampanias',
  rangoEdadesCampanias: 'catRangoEdadesCampanias'
};

@Injectable()
export class DocumentDbCatalogRepository implements CatalogRepository {
  private readonly persistence = new CatalogPersistenceOperations();

  constructor(private readonly connection: Connection) {}

  private collection(kind: CatalogKind): CatalogCollection {
    if (!this.connection.db) throw new Error('DocumentDB connection is not ready');
    return this.connection.db.collection(keyMap[kind]);
  }

  find(kind: CatalogKind) {
    return this.persistence.find(kind, this.collection(kind));
  }

  async findCurrency(id: string): Promise<Currency | undefined> {
    return this.persistence.findCurrency(this.collection('divisas'), id);
  }

  async updateCurrencyStatus(id: string, activo: boolean): Promise<boolean> {
    return this.persistence.updateCurrencyStatus(this.collection('divisas'), id, activo);
  }

  async createCurrency(currency: Currency, _context: OperationContext): Promise<boolean> {
    return this.persistence.createCurrency(this.collection('divisas'), currency, _context);
  }

  async compensateCurrency(id: string, _context: OperationContext): Promise<boolean> {
    return this.persistence.compensateCurrency(this.collection('divisas'), id, _context);
  }
}
