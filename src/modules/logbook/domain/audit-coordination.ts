import {
  AUDIT_ACTIONS,
  AUDIT_LIMITS,
  type AuditAction,
  type AuditDocument,
  validateAuditDocument
} from './audit-event';

export const AUDIT_COORDINATION_STATES = [
  'INICIADA',
  'PENDIENTE',
  'CONFIRMADA',
  'CANCELADA',
  'EXPIRADA',
  'REQUIERE_RECONCILIACION',
  'INCONSISTENTE'
] as const;
export type AuditCoordinationState = typeof AUDIT_COORDINATION_STATES[number];

export const AUDIT_CHANGE_STATES = [
  'CAMBIO_PENDIENTE',
  'CAMBIO_CONFIRMADO',
  'CAMBIO_CANCELADO'
] as const;
export type AuditChangeState = typeof AUDIT_CHANGE_STATES[number];

export const AUDIT_TRANSITION_REASONS = [
  'RESERVA_CREADA',
  'CAMBIO_APLICADO',
  'CAMBIO_NO_APLICADO',
  'DUPLICADO_SIN_CAMBIO',
  'VALIDACION_NEGOCIO',
  'RESERVA_EXPIRADA',
  'RESULTADO_DESCONOCIDO',
  'RESULTADO_INCONSISTENTE'
] as const;
export type AuditTransitionReason = typeof AUDIT_TRANSITION_REASONS[number];

export const CANCELLATION_REASONS = [
  'CAMBIO_NO_APLICADO',
  'DUPLICADO_SIN_CAMBIO',
  'VALIDACION_NEGOCIO'
] as const;
export type CancellationReason = typeof CANCELLATION_REASONS[number];

export const RECONCILIATION_RESULTS = [
  'APLICADO',
  'NO_APLICADO',
  'DESCONOCIDO',
  'INCONSISTENTE'
] as const;
export type ReconciliationResult = typeof RECONCILIATION_RESULTS[number];

export interface AuditTransition {
  readonly from: AuditCoordinationState;
  readonly to: AuditCoordinationState;
  readonly reason: AuditTransitionReason;
  readonly occurredAt: Date;
  readonly correlationId?: string;
}

export interface AuditCoordinationOperationProperties {
  readonly idOperacion: string;
  readonly idempotencyKey: string;
  readonly consumerId: string;
  readonly moduleId: string;
  readonly userId: string;
  readonly action: AuditAction;
  readonly actionDescription: string;
  readonly operationFingerprint: string;
  readonly previousState?: AuditDocument;
  readonly currentState?: AuditDocument;
  readonly verifiedState?: AuditDocument;
  readonly state: AuditCoordinationState;
  readonly changeState: AuditChangeState;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly expirationAt: Date;
  readonly transitions: readonly AuditTransition[];
  readonly auditEventId?: string;
  readonly requiresIncident?: boolean;
  readonly incidentCode?: string;
  readonly attempts?: number;
}

export class InvalidAuditCoordinationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidAuditCoordinationError';
  }
}

export class InvalidAuditTransitionError extends Error {
  constructor(
    public readonly from: AuditCoordinationState,
    public readonly to: AuditCoordinationState
  ) {
    super(`Transition from ${from} to ${to} is not allowed`);
    this.name = 'InvalidAuditTransitionError';
  }
}

export class AuditCoordinationOperation {
  readonly idOperacion: string;
  readonly idempotencyKey: string;
  readonly consumerId: string;
  readonly moduleId: string;
  readonly userId: string;
  readonly action: AuditAction;
  readonly actionDescription: string;
  readonly operationFingerprint: string;
  readonly previousState: AuditDocument | undefined;
  readonly currentState: AuditDocument | undefined;
  readonly verifiedState: AuditDocument | undefined;
  readonly state: AuditCoordinationState;
  readonly changeState: AuditChangeState;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly expirationAt: Date;
  readonly transitions: readonly AuditTransition[];
  readonly auditEventId: string | undefined;
  readonly requiresIncident: boolean;
  readonly incidentCode: string | undefined;
  readonly attempts: number;

  private constructor(properties: AuditCoordinationOperationProperties) {
    this.idOperacion = requiredText(properties.idOperacion, 'idOperacion', AUDIT_LIMITS.identifier);
    this.idempotencyKey = requiredText(properties.idempotencyKey, 'claveIdempotencia', AUDIT_LIMITS.identifier);
    this.consumerId = requiredText(properties.consumerId, 'idConsumidor', AUDIT_LIMITS.identifier);
    this.moduleId = requiredText(properties.moduleId, 'idModulo', AUDIT_LIMITS.module);
    this.userId = requiredText(properties.userId, 'idUsuario', AUDIT_LIMITS.userIdentifier);
    if (!AUDIT_ACTIONS.includes(properties.action)) {
      throw new InvalidAuditCoordinationError('tipoAccion is not supported');
    }
    this.action = properties.action;
    this.actionDescription = requiredText(properties.actionDescription, 'descripcionAccion', AUDIT_LIMITS.description);
    this.operationFingerprint = requiredFingerprint(properties.operationFingerprint);
    this.previousState = cloneOptionalDocument(properties.previousState);
    this.currentState = cloneOptionalDocument(properties.currentState);
    this.verifiedState = cloneOptionalDocument(properties.verifiedState);
    if (!AUDIT_COORDINATION_STATES.includes(properties.state)) {
      throw new InvalidAuditCoordinationError('estadoAuditoria is not supported');
    }
    if (!AUDIT_CHANGE_STATES.includes(properties.changeState)) {
      throw new InvalidAuditCoordinationError('estadoCambio is not supported');
    }
    this.state = properties.state;
    this.changeState = properties.changeState;
    this.createdAt = copyDate(properties.createdAt, 'fechaCreacion');
    this.updatedAt = copyDate(properties.updatedAt, 'fechaActualizacion');
    this.expirationAt = copyDate(properties.expirationAt, 'fechaExpiracion');
    if (this.expirationAt.getTime() <= this.createdAt.getTime()) {
      throw new InvalidAuditCoordinationError('fechaExpiracion must be after fechaCreacion');
    }
    this.transitions = Object.freeze(properties.transitions.map(copyTransition));
    this.auditEventId = properties.auditEventId;
    this.requiresIncident = properties.requiresIncident ?? false;
    this.incidentCode = properties.incidentCode;
    this.attempts = properties.attempts ?? 0;
    if (!Number.isInteger(this.attempts) || this.attempts < 0) {
      throw new InvalidAuditCoordinationError('attempts must be a non-negative integer');
    }
    Object.freeze(this);
  }

  static initiate(properties: Omit<AuditCoordinationOperationProperties,
    'state' | 'changeState' | 'transitions' | 'createdAt' | 'updatedAt'> & { readonly now: Date }): AuditCoordinationOperation {
    const now = copyDate(properties.now, 'now');
    return new AuditCoordinationOperation({
      ...properties,
      state: 'INICIADA',
      changeState: 'CAMBIO_PENDIENTE',
      createdAt: now,
      updatedAt: now,
      transitions: []
    });
  }

  static restore(properties: AuditCoordinationOperationProperties): AuditCoordinationOperation {
    return new AuditCoordinationOperation(properties);
  }

  prepare(expirationAt: Date, correlationId?: string): AuditCoordinationOperation {
    return this.transition('PENDIENTE', 'RESERVA_CREADA', expirationAt, correlationId);
  }

  confirm(now: Date, correlationId?: string): AuditCoordinationOperation {
    return this.transition('CONFIRMADA', 'CAMBIO_APLICADO', now, correlationId, {
      changeState: 'CAMBIO_CONFIRMADO'
    });
  }

  cancel(reason: CancellationReason, now: Date, correlationId?: string): AuditCoordinationOperation {
    if (!CANCELLATION_REASONS.includes(reason)) {
      throw new InvalidAuditCoordinationError('Cancellation reason is not supported');
    }
    return this.transition('CANCELADA', reason, now, correlationId, {
      changeState: 'CAMBIO_CANCELADO'
    });
  }

  expire(now: Date, correlationId?: string): AuditCoordinationOperation {
    return this.transition('EXPIRADA', 'RESERVA_EXPIRADA', now, correlationId);
  }

  requireReconciliation(reason: AuditTransitionReason, now: Date, correlationId?: string): AuditCoordinationOperation {
    return this.transition('REQUIERE_RECONCILIACION', reason, now, correlationId);
  }

  markInconsistent(now: Date, correlationId?: string): AuditCoordinationOperation {
    return this.transition('INCONSISTENTE', 'RESULTADO_INCONSISTENTE', now, correlationId, {
      requiresIncident: true,
      incidentCode: 'AUDIT_OPERATION_INCONSISTENT'
    });
  }

  withVerifiedState(verifiedState: AuditDocument | undefined): AuditCoordinationOperation {
    return AuditCoordinationOperation.restore({
      ...this.toProperties(),
      ...(verifiedState === undefined ? {} : { verifiedState }),
      updatedAt: new Date(this.updatedAt.getTime())
    });
  }

  withAuditEventId(auditEventId: string): AuditCoordinationOperation {
    return AuditCoordinationOperation.restore({
      ...this.toProperties(),
      auditEventId,
      updatedAt: new Date(this.updatedAt.getTime())
    });
  }

  incrementAttempts(): AuditCoordinationOperation {
    return AuditCoordinationOperation.restore({
      ...this.toProperties(),
      attempts: this.attempts + 1,
      updatedAt: new Date(this.updatedAt.getTime())
    });
  }

  isExpired(now: Date): boolean {
    return this.state === 'PENDIENTE' && now.getTime() >= this.expirationAt.getTime();
  }

  toProperties(): AuditCoordinationOperationProperties {
    return {
      idOperacion: this.idOperacion,
      idempotencyKey: this.idempotencyKey,
      consumerId: this.consumerId,
      moduleId: this.moduleId,
      userId: this.userId,
      action: this.action,
      actionDescription: this.actionDescription,
      operationFingerprint: this.operationFingerprint,
      ...(this.previousState === undefined ? {} : { previousState: this.previousState }),
      ...(this.currentState === undefined ? {} : { currentState: this.currentState }),
      ...(this.verifiedState === undefined ? {} : { verifiedState: this.verifiedState }),
      state: this.state,
      changeState: this.changeState,
      createdAt: new Date(this.createdAt.getTime()),
      updatedAt: new Date(this.updatedAt.getTime()),
      expirationAt: new Date(this.expirationAt.getTime()),
      transitions: this.transitions.map(copyTransition),
      ...(this.auditEventId === undefined ? {} : { auditEventId: this.auditEventId }),
      ...(this.requiresIncident ? { requiresIncident: true } : {}),
      ...(this.incidentCode === undefined ? {} : { incidentCode: this.incidentCode }),
      attempts: this.attempts
    };
  }

  private transition(
    nextState: AuditCoordinationState,
    reason: AuditTransitionReason,
    occurredAt: Date,
    correlationId?: string,
    overrides: Partial<Pick<AuditCoordinationOperationProperties, 'changeState' | 'requiresIncident' | 'incidentCode'>> = {}
  ): AuditCoordinationOperation {
    if (this.state === nextState) return this;
    if (!isAllowedTransition(this.state, nextState)) {
      throw new InvalidAuditTransitionError(this.state, nextState);
    }
    if (!AUDIT_TRANSITION_REASONS.includes(reason)) {
      throw new InvalidAuditCoordinationError('motivo is not supported');
    }
    const date = copyDate(occurredAt, 'occurredAt');
    const transition: AuditTransition = {
      from: this.state,
      to: nextState,
      reason,
      occurredAt: date,
      ...(correlationId === undefined ? {} : { correlationId: requiredText(correlationId, 'correlationId', AUDIT_LIMITS.identifier) })
    };
    return AuditCoordinationOperation.restore({
      ...this.toProperties(),
      state: nextState,
      changeState: overrides.changeState ?? this.changeState,
      updatedAt: date,
      transitions: [...this.transitions, transition],
      ...(overrides.requiresIncident === undefined ? {} : { requiresIncident: overrides.requiresIncident }),
      ...(overrides.incidentCode === undefined ? {} : { incidentCode: overrides.incidentCode })
    });
  }
}

export function isAllowedTransition(
  from: AuditCoordinationState,
  to: AuditCoordinationState
): boolean {
  const allowed: Readonly<Record<AuditCoordinationState, readonly AuditCoordinationState[]>> = {
    INICIADA: ['PENDIENTE'],
    PENDIENTE: ['CONFIRMADA', 'CANCELADA', 'EXPIRADA', 'REQUIERE_RECONCILIACION'],
    CONFIRMADA: ['INCONSISTENTE'],
    CANCELADA: [],
    EXPIRADA: ['REQUIERE_RECONCILIACION'],
    REQUIERE_RECONCILIACION: ['CONFIRMADA', 'CANCELADA', 'INCONSISTENTE'],
    INCONSISTENTE: []
  };
  return allowed[from].includes(to);
}

function requiredText(value: string, field: string, maxLength: number): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new InvalidAuditCoordinationError(`${field} is required`);
  }
  const normalized = value.trim();
  if (normalized.length > maxLength) {
    throw new InvalidAuditCoordinationError(`${field} exceeds the maximum length`);
  }
  if (/[\u0000-\u001F\u007F]/u.test(normalized) || /[${}]/u.test(normalized)) {
    throw new InvalidAuditCoordinationError(`${field} contains prohibited syntax`);
  }
  return normalized;
}

function requiredFingerprint(value: string): string {
  if (!/^[0-9a-f]{64}$/u.test(value)) {
    throw new InvalidAuditCoordinationError('huellaOperacion must be a SHA-256 hexadecimal digest');
  }
  return value;
}

function copyDate(value: Date, field: string): Date {
  if (!(value instanceof Date) || Number.isNaN(value.getTime())) {
    throw new InvalidAuditCoordinationError(`${field} must be a valid date`);
  }
  return new Date(value.getTime());
}

function cloneOptionalDocument(document: AuditDocument | undefined): AuditDocument | undefined {
  if (document === undefined) return undefined;
  return validateAuditDocument(document, 'coordinationEvidence');
}

function copyTransition(transition: AuditTransition): AuditTransition {
  if (!AUDIT_COORDINATION_STATES.includes(transition.from)
    || !AUDIT_COORDINATION_STATES.includes(transition.to)
    || !AUDIT_TRANSITION_REASONS.includes(transition.reason)) {
    throw new InvalidAuditCoordinationError('historialTransiciones contains unsupported values');
  }
  return Object.freeze({
    from: transition.from,
    to: transition.to,
    reason: transition.reason,
    occurredAt: new Date(transition.occurredAt.getTime()),
    ...(transition.correlationId === undefined ? {} : { correlationId: transition.correlationId })
  });
}
