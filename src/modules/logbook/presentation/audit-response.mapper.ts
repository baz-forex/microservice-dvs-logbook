import type { AuditEvent } from '../domain/audit-event';
import type { AuditEventSummary } from '../application/results';

export interface LegacyAuditEventResponse {
  readonly id: string;
  readonly idModulo: string;
  readonly idUsuario: string;
  readonly nombre?: string;
  readonly apellidoPaterno?: string;
  readonly apellidoMaterno?: string;
  readonly tipoAccion: AuditEvent['action'];
  readonly descripcionAccion: string;
  readonly detalle: boolean;
  readonly datosAnteriores?: AuditEvent['previousState'];
  readonly datosActuales?: AuditEvent['currentState'];
}

export function toLegacyAuditSummary(summary: AuditEventSummary): LegacyAuditEventResponse {
  return {
    ...identityFields(summary.identity),
    id: summary.id,
    idModulo: summary.moduleId,
    tipoAccion: summary.action,
    descripcionAccion: summary.description,
    detalle: summary.hasDetails
  };
}

export function toLegacyAuditEvent(event: AuditEvent): LegacyAuditEventResponse {
  if (!event.id) throw new Error('Persisted audit event identifier is required');
  return {
    ...identityFields(event.identity),
    id: event.id,
    idModulo: event.moduleId,
    tipoAccion: event.action,
    descripcionAccion: event.description,
    detalle: event.hasDetails,
    ...(event.previousState === undefined ? {} : { datosAnteriores: event.previousState }),
    ...(event.currentState === undefined ? {} : { datosActuales: event.currentState })
  };
}

function identityFields(identity: AuditEvent['identity']): {
  idUsuario: string;
  nombre?: string;
  apellidoPaterno?: string;
  apellidoMaterno?: string;
} {
  return {
    idUsuario: identity.userId,
    ...(identity.firstName === undefined ? {} : { nombre: identity.firstName }),
    ...(identity.paternalSurname === undefined ? {} : { apellidoPaterno: identity.paternalSurname }),
    ...(identity.maternalSurname === undefined ? {} : { apellidoMaterno: identity.maternalSurname })
  };
}
