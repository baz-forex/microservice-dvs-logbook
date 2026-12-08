import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import type { Connection } from 'mongoose';
import type { AppConfig } from '../../../config/config';
import type { CoordinationRepository } from '../application/coordination-ports';
import { LOGBOOK_CONFIG } from '../tokens';
import { AuditCoordinationPersistenceOperations, type CoordinationCollection, type HistoricalAuditCollection } from './audit-coordination.persistence';

@Injectable()
export class DocumentDbAuditCoordinationRepository implements CoordinationRepository, OnModuleInit {
  private readonly persistence: AuditCoordinationPersistenceOperations;
  private readonly createIndexOnStartup: boolean;

  constructor(
    private readonly connection: Connection,
    @Inject(LOGBOOK_CONFIG) config: AppConfig
  ) {
    if (!config.logbookDb || !config.logbookCollection || !config.coordinationCollection) {
      throw new Error('DocumentDB coordination configuration is required');
    }
    const database = connection.useDb(config.logbookDb).db;
    if (!database) throw new Error('DocumentDB connection is not ready');
    this.persistence = new AuditCoordinationPersistenceOperations(
      database.collection(config.coordinationCollection) as CoordinationCollection,
      database.collection(config.logbookCollection) as HistoricalAuditCollection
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
}
