import { AuditEvent, type AuditDocument } from '../../domain/audit-event';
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

export interface ConfirmAuditCommand {
  readonly idempotencyKey: string;
  readonly consumerId: string;
  readonly verifiedState?: AuditDocument;
  readonly correlationId?: string;
}

export class ConfirmAuditUseCase {
  constructor(
    private readonly repository: CoordinationRepository,
    private readonly policy: CoordinationPolicyPort,
    private readonly clock: CoordinationClock
  ) {}

  async execute(command: ConfirmAuditCommand) {
    ensureEnabled(this.policy);
    let current;
    try {
      current = await this.repository.findByKey(command.consumerId, command.idempotencyKey);
    } catch {
      throw new CoordinationPersistenceError();
    }
    if (!current) throw new CoordinationNotFoundError();
    if (current.state === 'CONFIRMADA' && current.auditEventId) {
      return { operation: current, auditEventId: current.auditEventId, eventCreated: false };
    }
    if (current.isExpired(this.clock.now())) {
      const expired = current.expire(this.clock.now(), command.correlationId);
      try {
        await this.repository.transition(expired, current.state);
      } catch {
        throw new CoordinationPersistenceError();
      }
      throw new CoordinationExpiredError();
    }
    if (current.state !== 'PENDIENTE' && current.state !== 'REQUIERE_RECONCILIACION') {
      throw new CoordinationStateConflictError();
    }
    if (command.verifiedState === undefined) {
      throw new CoordinationStateConflictError();
    }
    const updated = current
      .withVerifiedState(command.verifiedState)
      .confirm(this.clock.now(), command.correlationId);
    const event = AuditEvent.create({
      moduleId: updated.moduleId,
      identity: { userId: updated.userId },
      action: updated.action,
      description: updated.actionDescription,
      idempotencyKey: updated.idempotencyKey,
      ...(command.correlationId === undefined ? {} : { idCorrelacion: command.correlationId }),
      ...(updated.previousState === undefined ? {} : { previousState: updated.previousState }),
      ...(updated.currentState === undefined ? {} : { currentState: updated.currentState })
    });
    try {
      return await this.repository.confirmAndCreateEvent(updated, current.state, event);
    } catch (error) {
      if (error instanceof CoordinationStateConflictError || error instanceof CoordinationNotFoundError) {
        throw error;
      }
      throw new CoordinationPersistenceError();
    }
  }
}
