import { ObjectId } from 'mongodb';
import {
  AuditCoordinationOperation,
  AUDIT_CHANGE_STATES,
  AUDIT_COORDINATION_STATES,
  AUDIT_TRANSITION_REASONS,
  type AuditChangeState,
  type AuditCoordinationOperationProperties,
  type AuditCoordinationState,
  type AuditTransition
} from '../domain/audit-coordination';
import { AUDIT_ACTIONS, type AuditAction, type AuditDocument } from '../domain/audit-event';

export interface AuditCoordinationDocument {
  readonly _id?: ObjectId;
  readonly idOperacion: string;
  readonly idConsumidor: string;
  readonly claveIdempotencia: string;
  readonly huellaOperacion: string;
  readonly idModulo: string;
  readonly idUsuario: string;
  readonly tipoAccion: AuditAction;
  readonly descripcionAccion: string;
  readonly estadoAuditoria: AuditCoordinationState;
  readonly estadoCambio: AuditChangeState;
  readonly fechaCreacion: Date;
  readonly fechaActualizacion: Date;
  readonly fechaExpiracion: Date;
  readonly historialTransiciones: readonly AuditTransitionDocument[];
  readonly datosAnteriores?: AuditDocument;
  readonly datosActuales?: AuditDocument;
  readonly datosVerificados?: AuditDocument;
  readonly idBitacora?: string;
  readonly requiereIncidente?: boolean;
  readonly codigoIncidente?: string;
  readonly intentos: number;
}

export interface AuditTransitionDocument {
  readonly estadoAnterior: AuditCoordinationState;
  readonly estadoNuevo: AuditCoordinationState;
  readonly motivo: string;
  readonly fecha: Date;
  readonly idCorrelacion?: string;
}

export type AuditCoordinationInsertDocument = Omit<AuditCoordinationDocument, '_id'>;

export const COORDINATION_UNIQUE_INDEX = {
  name: 'ux_operacionesAuditoria_idConsumidor_claveIdempotencia',
  key: { idConsumidor: 1, claveIdempotencia: 1 } as const,
  unique: true
} as const;

export function toAuditCoordinationDocument(
  operation: AuditCoordinationOperation
): AuditCoordinationInsertDocument {
  return {
    idOperacion: operation.idOperacion,
    idConsumidor: operation.consumerId,
    claveIdempotencia: operation.idempotencyKey,
    huellaOperacion: operation.operationFingerprint,
    idModulo: operation.moduleId,
    idUsuario: operation.userId,
    tipoAccion: operation.action,
    descripcionAccion: operation.actionDescription,
    estadoAuditoria: operation.state,
    estadoCambio: operation.changeState,
    fechaCreacion: new Date(operation.createdAt.getTime()),
    fechaActualizacion: new Date(operation.updatedAt.getTime()),
    fechaExpiracion: new Date(operation.expirationAt.getTime()),
    historialTransiciones: operation.transitions.map(transition => ({
      estadoAnterior: transition.from,
      estadoNuevo: transition.to,
      motivo: transition.reason,
      fecha: new Date(transition.occurredAt.getTime()),
      ...(transition.correlationId === undefined ? {} : { idCorrelacion: transition.correlationId })
    })),
    ...(operation.previousState === undefined ? {} : { datosAnteriores: cloneDocument(operation.previousState) }),
    ...(operation.currentState === undefined ? {} : { datosActuales: cloneDocument(operation.currentState) }),
    ...(operation.verifiedState === undefined ? {} : { datosVerificados: cloneDocument(operation.verifiedState) }),
    ...(operation.auditEventId === undefined ? {} : { idBitacora: operation.auditEventId }),
    ...(operation.requiresIncident ? { requiereIncidente: true } : {}),
    ...(operation.incidentCode === undefined ? {} : { codigoIncidente: operation.incidentCode }),
    intentos: operation.attempts
  };
}

export function fromAuditCoordinationDocument(
  document: Readonly<Record<string, unknown>>
): AuditCoordinationOperation {
  const transitions = requiredArray(document.historialTransiciones, 'historialTransiciones')
    .map(value => fromTransition(value));
  const properties: AuditCoordinationOperationProperties = {
    idOperacion: requiredString(document.idOperacion, 'idOperacion'),
    idempotencyKey: requiredString(document.claveIdempotencia, 'claveIdempotencia'),
    consumerId: requiredString(document.idConsumidor, 'idConsumidor'),
    moduleId: requiredString(document.idModulo, 'idModulo'),
    userId: requiredString(document.idUsuario, 'idUsuario'),
    action: requiredAction(document.tipoAccion),
    actionDescription: requiredString(document.descripcionAccion, 'descripcionAccion'),
    operationFingerprint: requiredString(document.huellaOperacion, 'huellaOperacion'),
    ...(document.datosAnteriores === undefined ? {} : { previousState: requiredDocument(document.datosAnteriores, 'datosAnteriores') }),
    ...(document.datosActuales === undefined ? {} : { currentState: requiredDocument(document.datosActuales, 'datosActuales') }),
    ...(document.datosVerificados === undefined ? {} : { verifiedState: requiredDocument(document.datosVerificados, 'datosVerificados') }),
    state: requiredState(document.estadoAuditoria),
    changeState: requiredChangeState(document.estadoCambio),
    createdAt: requiredDate(document.fechaCreacion, 'fechaCreacion'),
    updatedAt: requiredDate(document.fechaActualizacion, 'fechaActualizacion'),
    expirationAt: requiredDate(document.fechaExpiracion, 'fechaExpiracion'),
    transitions,
    ...(typeof document.idBitacora === 'string' ? { auditEventId: document.idBitacora } : {}),
    ...(document.requiereIncidente === true ? { requiresIncident: true } : {}),
    ...(typeof document.codigoIncidente === 'string' ? { incidentCode: document.codigoIncidente } : {}),
    attempts: typeof document.intentos === 'number' ? document.intentos : 0
  };
  return AuditCoordinationOperation.restore(properties);
}

function fromTransition(value: unknown): AuditTransition {
  if (!value || typeof value !== 'object') throw new Error('Invalid persisted transition');
  const transition = value as Record<string, unknown>;
  return {
    from: requiredState(transition.estadoAnterior),
    to: requiredState(transition.estadoNuevo),
    reason: requiredReason(transition.motivo),
    occurredAt: requiredDate(transition.fecha, 'fecha'),
    ...(typeof transition.idCorrelacion === 'string' ? { correlationId: transition.idCorrelacion } : {})
  };
}

function requiredString(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error(`Invalid persisted coordination field: ${field}`);
  }
  return value;
}

function requiredDate(value: unknown, field: string): Date {
  if (!(value instanceof Date) || Number.isNaN(value.getTime())) {
    throw new Error(`Invalid persisted coordination date: ${field}`);
  }
  return new Date(value.getTime());
}

function requiredState(value: unknown): AuditCoordinationState {
  if (typeof value !== 'string' || !AUDIT_COORDINATION_STATES.includes(value as AuditCoordinationState)) {
    throw new Error('Invalid persisted coordination state');
  }
  return value as AuditCoordinationState;
}

function requiredChangeState(value: unknown): AuditChangeState {
  if (typeof value !== 'string' || !AUDIT_CHANGE_STATES.includes(value as AuditChangeState)) {
    throw new Error('Invalid persisted change state');
  }
  return value as AuditChangeState;
}

function requiredReason(value: unknown): AuditTransition['reason'] {
  if (typeof value !== 'string' || !AUDIT_TRANSITION_REASONS.includes(value as AuditTransition['reason'])) {
    throw new Error('Invalid persisted coordination reason');
  }
  return value as AuditTransition['reason'];
}

function requiredAction(value: unknown): AuditAction {
  if (typeof value !== 'string' || !AUDIT_ACTIONS.includes(value as AuditAction)) {
    throw new Error('Invalid persisted audit action');
  }
  return value as AuditAction;
}

function requiredDocument(value: unknown, field: string): AuditDocument {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`Invalid persisted coordination document: ${field}`);
  }
  return cloneDocument(value as AuditDocument);
}

function requiredArray(value: unknown, field: string): readonly unknown[] {
  if (!Array.isArray(value)) throw new Error(`Invalid persisted coordination field: ${field}`);
  return value;
}

function cloneDocument(document: AuditDocument): AuditDocument {
  return JSON.parse(JSON.stringify(document)) as AuditDocument;
}
