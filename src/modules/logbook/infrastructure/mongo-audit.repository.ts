import { Inject, Injectable, OnModuleDestroy } from '@nestjs/common';
import { MongoClient, type Db } from 'mongodb';
import type {
  AuditEventFilter,
  AuditEventPersistencePort
} from '../application/ports';
import type { AuditEvent } from '../domain/audit-event';
import type { AppConfig } from '../../../config/config';
import { LOGBOOK_CONFIG } from '../tokens';
import { AuditPersistenceOperations, type AuditCollection } from './audit.persistence';

@Injectable()
export class MongoAuditRepository
  implements AuditEventPersistencePort, OnModuleDestroy {
  private readonly client: MongoClient;
  private readonly database: Db;
  private readonly persistence: AuditPersistenceOperations;

  constructor(@Inject(LOGBOOK_CONFIG) config: AppConfig) {
    if (!config.mongoUri || !config.logbookDb || !config.logbookCollection) {
      throw new Error('Mongo configuration is required for MongoAuditRepository');
    }
    this.client = new MongoClient(config.mongoUri);
    this.database = this.client.db(config.logbookDb);
    this.persistence = new AuditPersistenceOperations(
      this.database.collection(config.logbookCollection) as AuditCollection
    );
  }

  register(event: AuditEvent): Promise<string> {
    return this.persistence.register(event);
  }

  findByFilters(filter: AuditEventFilter): Promise<readonly AuditEvent[]> {
    return this.persistence.findByFilters(filter);
  }

  findById(id: string): Promise<AuditEvent | undefined> {
    return this.persistence.findById(id);
  }

  async onModuleDestroy(): Promise<void> {
    await this.client.close();
  }
}
