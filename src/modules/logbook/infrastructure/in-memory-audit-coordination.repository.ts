import { ObjectId } from 'mongodb';
import type {
  CoordinationConfirmationResult,
  CoordinationCreateResult,
  CoordinationRepository,
  CoordinationTransitionResult
} from '../application/coordination-ports';
import {
  CoordinationNotFoundError,
  CoordinationStateConflictError
} from '../application/use-cases/coordination-use-case-errors';
import type {
  AuditCoordinationOperation,
  AuditCoordinationState
} from '../domain/audit-coordination';
import type { AuditEventPersistencePort } from '../application/ports';
import type { AuditEvent } from '../domain/audit-event';

export class InMemoryAuditCoordinationRepository implements CoordinationRepository {
  private readonly operations = new Map<string, AuditCoordinationOperation>();
  private readonly eventIds = new Map<string, string>();
  private queue: Promise<void> = Promise.resolve();

  constructor(private readonly historical: AuditEventPersistencePort) {}

  createOrGet(operation: AuditCoordinationOperation): Promise<CoordinationCreateResult> {
    return this.serialized(() => {
      const key = this.key(operation.consumerId, operation.idempotencyKey);
      const current = this.operations.get(key);
      if (current) return { operation: current, created: false };
      this.operations.set(key, operation);
      return { operation, created: true };
    });
  }

  findByKey(consumerId: string, idempotencyKey: string): Promise<AuditCoordinationOperation | undefined> {
    return this.serialized(() => this.operations.get(this.key(consumerId, idempotencyKey)));
  }

  transition(
    operation: AuditCoordinationOperation,
    expectedState: AuditCoordinationState
  ): Promise<CoordinationTransitionResult> {
    return this.serialized(() => {
      const key = this.key(operation.consumerId, operation.idempotencyKey);
      const current = this.operations.get(key);
      if (!current) throw new CoordinationNotFoundError();
      if (current.state !== expectedState) return { operation: current, changed: false };
      this.operations.set(key, operation);
      return { operation, changed: true };
    });
  }

  confirmAndCreateEvent(
    operation: AuditCoordinationOperation,
    expectedState: AuditCoordinationState,
    event: AuditEvent
  ): Promise<CoordinationConfirmationResult> {
    return this.serialized(async () => {
      const key = this.key(operation.consumerId, operation.idempotencyKey);
      const current = this.operations.get(key);
      if (!current) throw new CoordinationNotFoundError();
      if (current.state === 'CONFIRMADA' && current.auditEventId) {
        return { operation: current, auditEventId: current.auditEventId, eventCreated: false };
      }
      if (current.state !== expectedState) throw new CoordinationStateConflictError();
      const knownEventId = this.eventIds.get(key);
      const auditEventId = knownEventId ?? await this.historical.register(event, {
        idConsumidor: operation.consumerId
      });
      this.eventIds.set(key, auditEventId);
      const confirmed = operation.withAuditEventId(auditEventId).confirm(
        operation.updatedAt
      );
      this.operations.set(key, confirmed);
      return {
        operation: confirmed,
        auditEventId,
        eventCreated: knownEventId === undefined
      };
    });
  }

  private key(consumerId: string, idempotencyKey: string): string {
    return `${consumerId}\u0000${idempotencyKey}`;
  }

  private serialized<T>(operation: () => T | Promise<T>): Promise<T> {
    const next = this.queue.then(operation, operation);
    this.queue = next.then(() => undefined, () => undefined);
    return next;
  }
}

export function createSyntheticAuditEventId(): string {
  return new ObjectId().toHexString();
}
