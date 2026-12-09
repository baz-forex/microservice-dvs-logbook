import type { AuditDocument } from '../../domain/audit-event';
import {
  CANCELLATION_REASONS,
  type CancellationReason
} from '../../domain/audit-coordination';
import type {
  CoordinationClock,
  CoordinationPolicyPort,
  CoordinationRepository
} from '../coordination-ports';
import {
  CoordinationNotFoundError,
  CoordinationStateConflictError,
  CoordinationExpiredError,
  CoordinationPersistenceError
} from './coordination-use-case-errors';
import { ensureEnabled } from './prepare-audit.use-case';

export interface CancelAuditCommand {
  readonly idempotencyKey: string;
  readonly consumerId: string;
  readonly reason: CancellationReason;
  readonly verifiedState?: AuditDocument;
  readonly correlationId?: string;
}

export class CancelAuditUseCase {
  constructor(
    private readonly repository: CoordinationRepository,
    private readonly policy: CoordinationPolicyPort,
    private readonly clock: CoordinationClock
  ) {}

  async execute(command: CancelAuditCommand) {
    ensureEnabled(this.policy);
    if (!CANCELLATION_REASONS.includes(command.reason)) {
      throw new CoordinationStateConflictError();
    }
    let current;
    try {
      current = await this.repository.findByKey(command.consumerId, command.idempotencyKey);
    } catch {
      throw new CoordinationPersistenceError();
    }
    if (!current) throw new CoordinationNotFoundError();
    if (current.state === 'CANCELADA') return { operation: current, changed: false };
    if (current.isExpired(this.clock.now())) {
      try {
        await this.repository.transition(
          current.expire(this.clock.now(), command.correlationId),
          current.state
        );
      } catch {
        throw new CoordinationPersistenceError();
      }
      throw new CoordinationExpiredError();
    }
    if (current.state !== 'PENDIENTE' && current.state !== 'REQUIERE_RECONCILIACION') {
      throw new CoordinationStateConflictError();
    }
    const updated = current.cancel(command.reason, this.clock.now(), command.correlationId);
    try {
      return await this.repository.transition(updated, current.state);
    } catch (error) {
      if (error instanceof CoordinationStateConflictError || error instanceof CoordinationNotFoundError) {
        throw error;
      }
      throw new CoordinationPersistenceError();
    }
  }
}
