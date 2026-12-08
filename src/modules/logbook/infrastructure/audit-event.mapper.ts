import { ObjectId } from 'mongodb';
import {
  AuditEvent,
  AUDIT_ACTIONS,
  type AuditAction,
  type AuditDocument,
  type AuditIdentity
} from '../domain/audit-event';

/**
 * Infrastructure representation of a native ObjectId bitácora document.
 *
 * This type deliberately does not leak into the domain or presentation layers.
 * Legacy documents with string `_id` values are intentionally not supported.
 */
export interface AuditEventDocument {
  readonly _id: ObjectId;
  readonly idModulo: string;
  readonly idUsuario: string;
  readonly nombre?: string;
  readonly apellidoPaterno?: string;
  readonly apellidoMaterno?: string;
  readonly tipoAccion: AuditAction;
  readonly descripcionAccion: string;
  readonly idConsumidor: string;
  readonly claveIdempotencia?: string;
  readonly idCorrelacion?: string;
  readonly datosAnteriores?: AuditDocument;
  readonly datosActuales?: AuditDocument;
}

export type AuditEventInsertDocument = Omit<AuditEventDocument, '_id'> & {
  readonly idConsumidor: string;
  readonly claveIdempotencia: string;
};

export function toAuditEventDocument(
  event: AuditEvent,
  context: { readonly idConsumidor: string }
): AuditEventInsertDocument {
  if (!event.idempotencyKey) throw new Error('Audit event idempotency key is required');
  return {
    idModulo: event.moduleId,
    idUsuario: event.identity.userId,
    ...(event.identity.firstName === undefined ? {} : { nombre: event.identity.firstName }),
    ...(event.identity.paternalSurname === undefined ? {} : { apellidoPaterno: event.identity.paternalSurname }),
    ...(event.identity.maternalSurname === undefined ? {} : { apellidoMaterno: event.identity.maternalSurname }),
    tipoAccion: event.action,
    descripcionAccion: event.description,
    idConsumidor: context.idConsumidor,
    claveIdempotencia: event.idempotencyKey,
    ...(event.idCorrelacion === undefined ? {} : { idCorrelacion: event.idCorrelacion }),
    ...(event.previousState === undefined ? {} : { datosAnteriores: copyDocument(event.previousState) }),
    ...(event.currentState === undefined ? {} : { datosActuales: copyDocument(event.currentState) })
  };
}

export function fromAuditEventDocument(document: Readonly<Record<string, unknown>>): AuditEvent {
  requiredString(document.idConsumidor, 'idConsumidor');
  const firstName = optionalString(document.nombre);
  const paternalSurname = optionalString(document.apellidoPaterno);
  const maternalSurname = optionalString(document.apellidoMaterno);
  const identity: AuditIdentity = {
    userId: requiredString(document.idUsuario, 'idUsuario'),
    ...(firstName === undefined ? {} : { firstName }),
    ...(paternalSurname === undefined ? {} : { paternalSurname }),
    ...(maternalSurname === undefined ? {} : { maternalSurname })
  };
  const action = requiredString(document.tipoAccion, 'tipoAccion');
  if (!AUDIT_ACTIONS.includes(action as AuditAction)) {
    throw new Error('Invalid persisted audit action');
  }

  const idCorrelacion = optionalString(document.idCorrelacion);
  const previousState = optionalDocument(document.datosAnteriores, 'datosAnteriores');
  const currentState = optionalDocument(document.datosActuales, 'datosActuales');

  return AuditEvent.create({
    id: requiredObjectId(document._id).toHexString(),
    moduleId: requiredString(document.idModulo, 'idModulo'),
    identity,
    action: action as AuditAction,
    description: requiredString(document.descripcionAccion, 'descripcionAccion'),
    ...(typeof document.claveIdempotencia === 'string'
      ? { idempotencyKey: document.claveIdempotencia }
      : {}),
    ...(idCorrelacion === undefined ? {} : { idCorrelacion }),
    ...(previousState === undefined ? {} : { previousState }),
    ...(currentState === undefined ? {} : { currentState })
  });
}

function requiredObjectId(value: unknown): ObjectId {
  if (!(value instanceof ObjectId)) {
    throw new Error('Invalid persisted audit field: _id');
  }
  return value;
}

function requiredString(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error(`Invalid persisted audit field: ${field}`);
  }
  return value;
}

function optionalString(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

function optionalDocument(value: unknown, field: string): AuditDocument | undefined {
  if (value === undefined || value === null) return undefined;
  if (!isRecord(value) || Array.isArray(value)) throw new Error(`Invalid persisted audit document: ${field}`);
  return copyDocument(value as AuditDocument);
}

function copyDocument(document: AuditDocument): AuditDocument {
  return JSON.parse(JSON.stringify(document)) as AuditDocument;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
