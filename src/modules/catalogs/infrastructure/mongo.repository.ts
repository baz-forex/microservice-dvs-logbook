import { Inject, Injectable, OnModuleDestroy } from '@nestjs/common';
import { MongoClient, type Db } from 'mongodb';
import type { AppConfig } from '../../../config/config';
import type { Currency, OperationContext } from '../domain/models';
import type { CatalogKind, CatalogRepository } from '../domain/ports';
import {
  CatalogPersistenceOperations,
  type CatalogCollection,
} from './catalog.persistence';
import { APP_CONFIG } from '../tokens';

const keyMap: Record<CatalogKind, string> = {
  paises: 'CATALOG_NATIONALITIES_COLLECTION', estados: 'CATALOG_STATES_COLLECTION', divisas: 'CATALOG_CURRENCIES_COLLECTION',
  identificaciones: 'CATALOG_IDENTIFICATIONS_COLLECTION', estatusCotizacion: 'CATALOG_QUOTE_STATUS_COLLECTION',
  tipoOperacion: 'CATALOG_OPERATION_TYPES_COLLECTION', tipoCliente: 'CATALOG_CLIENT_TYPES_COLLECTION',
  perfilClienteCampanias: 'CATALOG_CAMPAIGN_PROFILE_COLLECTION', tipoLimiteCampanias: 'CATALOG_CAMPAIGN_LIMIT_TYPE_COLLECTION',
  tipoAcumuladoCampanias: 'CATALOG_CAMPAIGN_ACCUMULATED_TYPE_COLLECTION', estatusCampanias: 'CATALOG_CAMPAIGN_STATUS_COLLECTION',
  rangoEdadesCampanias: 'CATALOG_CAMPAIGN_AGE_RANGE_COLLECTION'
};

@Injectable()
export class MongoCatalogRepository implements CatalogRepository, OnModuleDestroy {
  private readonly client: MongoClient;
  private readonly database: Db;
  private readonly persistence = new CatalogPersistenceOperations();
  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {
    if (!config.mongoUri || !config.catalogsDb) throw new Error('Mongo configuration is required for MongoCatalogRepository');
    this.client = new MongoClient(config.mongoUri);
    this.database = this.client.db(config.catalogsDb);
  }
  private collection(kind: CatalogKind): CatalogCollection {
    return this.database.collection(this.config.collections[keyMap[kind]] as string);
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
  async onModuleDestroy(): Promise<void> { await this.client.close(); }
}
