import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import type { Connection } from 'mongoose';
import type {
  AuditEventFilter,
  AuditEventPersistencePort
} from '../application/ports';
import type { AuditEvent } from '../domain/audit-event';
import type { AppConfig } from '../../../config/config';
import { LOGBOOK_CONFIG } from '../tokens';
import { AuditPersistenceOperations, type AuditCollection } from './audit.persistence';

@Injectable()
export class DocumentDbAuditRepository
  implements AuditEventPersistencePort, OnModuleInit {
  private readonly persistence: AuditPersistenceOperations;

  constructor(
    private readonly connection: Connection,
    @Inject(LOGBOOK_CONFIG) config: AppConfig
  ) {
    if (!config.logbookDb || !config.logbookCollection) {
      throw new Error('DocumentDB configuration is required for DocumentDbAuditRepository');
    }
    const database = connection.useDb(config.logbookDb).db;
    if (!database) throw new Error('DocumentDB connection is not ready');
    this.persistence = new AuditPersistenceOperations(
      database.collection(config.logbookCollection) as AuditCollection
    );
  }

  register(event: AuditEvent, context: { readonly idConsumidor: string }): Promise<string> {
    return this.persistence.register(event, context);
  }

  async onModuleInit(): Promise<void> {
    await this.persistence.ensureIdempotencyIndex();
  }

  findByFilters(filter: AuditEventFilter): Promise<readonly AuditEvent[]> {
    return this.persistence.findByFilters(filter);
  }

  findById(id: string): Promise<AuditEvent | undefined> {
    return this.persistence.findById(id);
  }
}
