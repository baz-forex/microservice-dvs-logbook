import type { AuditDocument } from "../../domain/audit-event";
import type { ReconciliationResult } from "../../domain/audit-coordination";
import type {
  CoordinationClock,
  CoordinationPolicyPort,
  CoordinationRepository,
} from "../coordination-ports";
import {
  CoordinationNotFoundError,
  CoordinationStateConflictError,
  CoordinationPersistenceError,
} from "./coordination-use-case-errors";
import { ensureEnabled } from "./prepare-audit.use-case";
import { ConfirmAuditUseCase } from "./confirm-audit.use-case";
import { CancelAuditUseCase } from "./cancel-audit.use-case";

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
    private readonly cancel: CancelAuditUseCase,
  ) {}

  async execute(command: ReconcileAuditCommand) {
    ensureEnabled(this.policy);
    let current;
    try {
      current = await this.repository.findByKey(
        command.consumerId,
        command.idempotencyKey,
      );
    } catch {
      throw new CoordinationPersistenceError();
    }
    if (!current) throw new CoordinationNotFoundError();
    if (command.result === "APLICADO") {
      if (current.state === "CONFIRMADA" && current.auditEventId) {
        return {
          operation: current,
          auditEventId: current.auditEventId,
          eventCreated: false,
        };
      }
      return this.confirm.execute({
        idempotencyKey: command.idempotencyKey,
        consumerId: command.consumerId,
        ...(command.verifiedState === undefined
          ? {}
          : { verifiedState: command.verifiedState }),
        ...(command.correlationId === undefined
          ? {}
          : { correlationId: command.correlationId }),
      });
    }
    if (command.result === "NO_APLICADO") {
      if (current.state === "CONFIRMADA") {
        const inconsistent = current.markInconsistent(
          this.clock.now(),
          command.correlationId,
        );
        return this.repository.transition(inconsistent, current.state);
      }
      if (current.state === "CANCELADA")
        return { operation: current, changed: false };
      return this.cancel.execute({
        idempotencyKey: command.idempotencyKey,
        consumerId: command.consumerId,
        reason: "CAMBIO_NO_APLICADO",
        ...(command.verifiedState === undefined
          ? {}
          : { verifiedState: command.verifiedState }),
        ...(command.correlationId === undefined
          ? {}
          : { correlationId: command.correlationId }),
      });
    }
    if (command.result === "DESCONOCIDO") {
      if (current.state === "REQUIERE_RECONCILIACION")
        return { operation: current, changed: false };
      if (current.state !== "PENDIENTE" && current.state !== "EXPIRADA") {
        throw new CoordinationStateConflictError();
      }
      const uncertain = current
        .requireReconciliation(
          "RESULTADO_DESCONOCIDO",
          this.clock.now(),
          command.correlationId,
        )
        .withVerifiedState(command.verifiedState);
      return this.repository.transition(uncertain, current.state);
    }
    if (current.state === "INCONSISTENTE")
      return { operation: current, changed: false };
    if (current.state === "CONFIRMADA") {
      throw new CoordinationStateConflictError();
    }
    const inconsistent = current
      .withVerifiedState(command.verifiedState)
      .markInconsistent(this.clock.now(), command.correlationId);
    return this.repository.transition(inconsistent, current.state);
  }
}
