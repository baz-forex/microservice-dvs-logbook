import type { AuditDocument } from '../../domain/audit-event';
import type { ReconciliationResult } from '../../domain/audit-coordination';
import type {
  CoordinationClock,
  CoordinationPolicyPort,
  CoordinationRepository
} from '../coordination-ports';
import {
  CoordinationNotFoundError,
  CoordinationStateConflictError
} from './coordination-use-case-errors';
import { ensureEnabled } from './prepare-audit.use-case';
import { ConfirmAuditUseCase } from './confirm-audit.use-case';
import { CancelAuditUseCase } from './cancel-audit.use-case';

export interface ReconcileAuditCommand {
  readonly idempotencyKey: string;
  readonly consumerId: string;
  readonly result: ReconciliationResult;
  readonly verifiedState?: AuditDocument;
  readonly correlationId?: string;
}

export class ReconcileAuditUseCase {
  constructor(
    private readonly repository: CoordinationRepository,
    private readonly policy: CoordinationPolicyPort,
    private readonly clock: CoordinationClock,
    private readonly confirm: ConfirmAuditUseCase,
    private readonly cancel: CancelAuditUseCase
  ) {}

  async execute(command: ReconcileAuditCommand) {
    ensureEnabled(this.policy);
    const current = await this.repository.findByKey(command.consumerId, command.idempotencyKey);
    if (!current) throw new CoordinationNotFoundError();
    if (command.result === 'APPLIED') {
      if (current.state === 'CONFIRMED' && current.auditEventId) {
        return { operation: current, auditEventId: current.auditEventId, eventCreated: false };
      }
      return this.confirm.execute({
        idempotencyKey: command.idempotencyKey,
        consumerId: command.consumerId,
        ...(command.verifiedState === undefined ? {} : { verifiedState: command.verifiedState }),
        ...(command.correlationId === undefined ? {} : { correlationId: command.correlationId })
      });
    }
    if (command.result === 'NOT_APPLIED') {
      if (current.state === 'CONFIRMED') {
        const inconsistent = current.markInconsistent(this.clock.now(), command.correlationId);
        return this.repository.transition(inconsistent, current.state);
      }
      if (current.state === 'CANCELLED') return { operation: current, changed: false };
      return this.cancel.execute({
        idempotencyKey: command.idempotencyKey,
        consumerId: command.consumerId,
        reason: 'CHANGE_NOT_APPLIED',
        ...(command.verifiedState === undefined ? {} : { verifiedState: command.verifiedState }),
        ...(command.correlationId === undefined ? {} : { correlationId: command.correlationId })
      });
    }
    if (command.result === 'UNKNOWN') {
      if (current.state === 'REQUIRES_RECONCILIATION') return { operation: current, changed: false };
      if (current.state !== 'PENDING' && current.state !== 'EXPIRED') {
        throw new CoordinationStateConflictError();
      }
      const uncertain = current.requireReconciliation(
        'RESULT_UNKNOWN',
        this.clock.now(),
        command.correlationId
      ).withVerifiedState(command.verifiedState);
      return this.repository.transition(uncertain, current.state);
    }
    if (current.state === 'INCONSISTENT') return { operation: current, changed: false };
    if (current.state === 'CONFIRMED') {
      throw new CoordinationStateConflictError();
    }
    const inconsistent = current
      .withVerifiedState(command.verifiedState)
      .markInconsistent(this.clock.now(), command.correlationId);
    return this.repository.transition(inconsistent, current.state);
  }
}
