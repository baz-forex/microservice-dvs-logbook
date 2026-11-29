import { Injectable } from '@nestjs/common';
import type { AuditEvent } from '../domain/audit-event';
import type { AuditEventFilter, AuditEventPersistencePort } from '../application/ports';
import { DuplicateAuditEventError } from '../application/use-cases/audit-use-case-errors';

@Injectable()
export class InMemoryAuditEventPersistenceAdapter implements AuditEventPersistencePort {
  private readonly events = new Map<string, AuditEvent>();

  async register(event: AuditEvent): Promise<string> {
    if (this.events.has(event.id)) throw new DuplicateAuditEventError();
    this.events.set(event.id, event);
    return event.id;
  }

  async findByFilters(filter: AuditEventFilter): Promise<readonly AuditEvent[]> {
    return [...this.events.values()]
      .filter(event => event.moduleId === filter.moduleId)
      .filter(event => filter.userId === undefined || event.identity.userId === filter.userId)
      .filter(event => filter.startDate === undefined || event.id >= filter.startDate)
      .filter(event => filter.endDate === undefined || event.id <= filter.endDate)
      .sort((left, right) => right.id.localeCompare(left.id));
  }

  async findById(id: string): Promise<AuditEvent | undefined> {
    return this.events.get(id);
  }
}

export { InMemoryAuditEventPersistenceAdapter as InMemoryAuditEventRegistrationAdapter };
