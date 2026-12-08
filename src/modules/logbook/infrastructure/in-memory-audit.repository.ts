import { Injectable } from '@nestjs/common';
import { ObjectId } from 'mongodb';
import type { AuditEvent } from '../domain/audit-event';
import type { AuditEventFilter, AuditEventPersistencePort, AuditRegistrationContext } from '../application/ports';
import { DuplicateAuditEventError } from '../application/use-cases/audit-use-case-errors';

@Injectable()
export class InMemoryAuditEventPersistenceAdapter implements AuditEventPersistencePort {
  private readonly events = new Map<string, AuditEvent>();
  private readonly idempotencyKeys = new Set<string>();

  async register(event: AuditEvent, context: AuditRegistrationContext): Promise<string> {
    const idempotencyKey = event.idempotencyKey;
    if (!idempotencyKey) throw new Error('Audit event idempotency key is required');
    const key = `${context.idConsumidor}\u0000${idempotencyKey}`;
    if (this.idempotencyKeys.has(key)) throw new DuplicateAuditEventError();
    const id = new ObjectId().toHexString();
    const persistedEvent = event.withId(id);
    this.idempotencyKeys.add(key);
    this.events.set(id, persistedEvent);
    return id;
  }

  async findByFilters(filter: AuditEventFilter): Promise<readonly AuditEvent[]> {
    return [...this.events.values()]
      .filter(event => event.moduleId === filter.moduleId)
      .filter(event => filter.userId === undefined || event.identity.userId === filter.userId)
      .filter(event => filter.startDate === undefined || (event.id ?? '') >= filter.startDate)
      .filter(event => filter.endDate === undefined || (event.id ?? '') <= filter.endDate)
      .sort((left, right) => (right.id ?? '').localeCompare(left.id ?? ''));
  }

  async findById(id: string): Promise<AuditEvent | undefined> {
    return this.events.get(id);
  }
}

export { InMemoryAuditEventPersistenceAdapter as InMemoryAuditEventRegistrationAdapter };
