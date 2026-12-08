import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { MongoClient, type Db } from 'mongodb';
import type { AppConfig } from '../../../config/config';
import type { CoordinationRepository } from '../application/coordination-ports';
import { LOGBOOK_CONFIG } from '../tokens';
import { AuditCoordinationPersistenceOperations, type CoordinationCollection, type HistoricalAuditCollection } from './audit-coordination.persistence';
import { Inject } from '@nestjs/common';

@Injectable()
export class MongoAuditCoordinationRepository implements CoordinationRepository, OnModuleInit, OnModuleDestroy {
  private readonly client: MongoClient;
  private readonly database: Db;
  private readonly persistence: AuditCoordinationPersistenceOperations;
  private readonly createIndexOnStartup: boolean;

  constructor(@Inject(LOGBOOK_CONFIG) config: AppConfig) {
    if (!config.mongoUri || !config.logbookDb || !config.logbookCollection || !config.coordinationCollection) {
      throw new Error('Mongo coordination configuration is required');
    }
    this.client = new MongoClient(config.mongoUri);
    this.database = this.client.db(config.logbookDb);
    this.persistence = new AuditCoordinationPersistenceOperations(
      this.database.collection(config.coordinationCollection) as CoordinationCollection,
      this.database.collection(config.logbookCollection) as HistoricalAuditCollection
    );
    this.createIndexOnStartup = config.coordinationIndexManagementEnabled;
  }

  createOrGet(...args: Parameters<CoordinationRepository['createOrGet']>): ReturnType<CoordinationRepository['createOrGet']> {
    return this.persistence.createOrGet(...args);
  }

  findByKey(...args: Parameters<CoordinationRepository['findByKey']>): ReturnType<CoordinationRepository['findByKey']> {
    return this.persistence.findByKey(...args);
  }

  transition(...args: Parameters<CoordinationRepository['transition']>): ReturnType<CoordinationRepository['transition']> {
    return this.persistence.transition(...args);
  }

  confirmAndCreateEvent(...args: Parameters<CoordinationRepository['confirmAndCreateEvent']>): ReturnType<CoordinationRepository['confirmAndCreateEvent']> {
    return this.persistence.confirmAndCreateEvent(...args);
  }

  ensureUniqueIndex(): Promise<void> {
    return this.persistence.ensureUniqueIndex();
  }

  async onModuleInit(): Promise<void> {
    if (this.createIndexOnStartup) await this.ensureUniqueIndex();
  }

  async onModuleDestroy(): Promise<void> {
    await this.client.close();
  }
}
