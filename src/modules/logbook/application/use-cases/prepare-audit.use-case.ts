import { AuditCoordinationOperation } from '../../domain/audit-coordination';
import type { AuditAction, AuditDocument } from '../../domain/audit-event';
import { calculateOperationFingerprint } from '../../domain/audit-operation-fingerprint';
import type {
  CoordinationClock,
  CoordinationPolicyPort,
  CoordinationRepository
} from '../coordination-ports';
import {
  CoordinationFeatureDisabledError,
  IdempotencyConflictError,
  CoordinationPersistenceError
} from './coordination-use-case-errors';

export interface PrepareAuditCommand {
  readonly idOperacion: string;
  readonly claveIdempotencia: string;
  readonly idConsumidor: string;
  readonly idModulo: string;
  readonly idUsuario: string;
  readonly tipoAccion: AuditAction;
  readonly descripcionAccion: string;
  readonly datosAnteriores?: AuditDocument;
  readonly datosActuales?: AuditDocument;
  readonly idCorrelacion?: string;
}

export class PrepareAuditUseCase {
  constructor(
    private readonly repository: CoordinationRepository,
    private readonly policy: CoordinationPolicyPort,
    private readonly clock: CoordinationClock
  ) {}

  async execute(command: PrepareAuditCommand) {
    ensureEnabled(this.policy);
    const now = this.clock.now();
    const fingerprint = calculateOperationFingerprint({
      idOperacion: command.idOperacion,
      idModulo: command.idModulo,
      idUsuario: command.idUsuario,
      tipoAccion: command.tipoAccion,
      descripcionAccion: command.descripcionAccion,
      ...(command.datosAnteriores === undefined ? {} : { datosAnteriores: command.datosAnteriores }),
      ...(command.datosActuales === undefined ? {} : { datosActuales: command.datosActuales })
    });
    const operation = AuditCoordinationOperation.initiate({
      idOperacion: command.idOperacion,
      idempotencyKey: command.claveIdempotencia,
      consumerId: command.idConsumidor,
      moduleId: command.idModulo,
      userId: command.idUsuario,
      action: command.tipoAccion,
      actionDescription: command.descripcionAccion,
      operationFingerprint: fingerprint,
      ...(command.datosAnteriores === undefined ? {} : { previousState: command.datosAnteriores }),
      ...(command.datosActuales === undefined ? {} : { currentState: command.datosActuales }),
      now,
      expirationAt: new Date(now.getTime() + this.policy.getReservationDurationMs()),
      requiresIncident: false,
      attempts: 0
    });
    const prepared = operation.prepare(
      operation.expirationAt,
      command.idCorrelacion
    );
    let result;
    try {
      result = await this.repository.createOrGet(prepared);
    } catch (error) {
      throw error instanceof IdempotencyConflictError
        ? error
        : new CoordinationPersistenceError();
    }
    if (result.operation.operationFingerprint !== fingerprint) {
      throw new IdempotencyConflictError();
    }
    return result;
  }
}

function ensureEnabled(policy: CoordinationPolicyPort): void {
  if (!policy.isEnabled()) {
    throw new CoordinationFeatureDisabledError();
  }
}

export { ensureEnabled };
