import type {
  AuditCoordinationOperation,
  AuditCoordinationState
} from '../domain/audit-coordination';
import type { AuditEvent } from '../domain/audit-event';

export interface CoordinationRepository {
  createOrGet(
    operation: AuditCoordinationOperation
  ): Promise<CoordinationCreateResult>;
  findByKey(
    consumerId: string,
    idempotencyKey: string
  ): Promise<AuditCoordinationOperation | undefined>;
  transition(
    operation: AuditCoordinationOperation,
    expectedState: AuditCoordinationState
  ): Promise<CoordinationTransitionResult>;
  confirmAndCreateEvent(
    operation: AuditCoordinationOperation,
    expectedState: AuditCoordinationState,
    event: AuditEvent
  ): Promise<CoordinationConfirmationResult>;
  ensureUniqueIndex?(): Promise<void>;
}

export interface CoordinationCreateResult {
  readonly operation: AuditCoordinationOperation;
  readonly created: boolean;
}

export interface CoordinationTransitionResult {
  readonly operation: AuditCoordinationOperation;
  readonly changed: boolean;
}

export interface CoordinationConfirmationResult {
  readonly operation: AuditCoordinationOperation;
  readonly auditEventId: string;
  readonly eventCreated: boolean;
}

export interface CoordinationClock {
  now(): Date;
}

export interface CoordinationIdGenerator {
  next(): string;
}

export interface CoordinationPolicyPort {
  getReservationDurationMs(): number;
  isEnabled(): boolean;
}
