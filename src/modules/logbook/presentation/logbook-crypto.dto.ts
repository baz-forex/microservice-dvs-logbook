import { EncryptionMethod } from "@gs/crypto";
import type { AuditAction, AuditDocument } from "../domain/audit-event";
import { ReconciliationResult } from "../domain/audit-coordination";

/**
 * Presentation metadata for fields whose content belongs to the audit payload.
 * The envelope is intentionally absent from every metadata class.
 */
export class RegisterAuditRequestEncryption {
  @EncryptionMethod("AES_GCM")
  idOperacion?: String;

  @EncryptionMethod("AES_GCM")
  claveIdempotencia?: String;

  @EncryptionMethod("AES_GCM")
  idUsuario?: String;

  @EncryptionMethod("AES_GCM")
  idModulo?: String;

  @EncryptionMethod("AES_GCM")
  tipoAccion?: AuditAction;

  @EncryptionMethod("AES_GCM")
  descripcion?: String;

  @EncryptionMethod("AES_GCM")
  motivo?: String;

  @EncryptionMethod("AES_GCM")
  resultado?: String;

  @EncryptionMethod("AES_GCM")
  nombre?: String;

  @EncryptionMethod("AES_GCM")
  apellidoPaterno?: String;

  @EncryptionMethod("AES_GCM")
  apellidoMaterno?: String;

  @EncryptionMethod("AES_GCM")
  datosAnteriores?: AuditDocument;

  @EncryptionMethod("AES_GCM")
  datosActuales?: AuditDocument;

  @EncryptionMethod("AES_GCM")
  datosVerificados?: AuditDocument;
}

export class CoordinationRequestEncryption {
  @EncryptionMethod("AES_GCM")
  idOperacion?: String;

  @EncryptionMethod("AES_GCM")
  claveIdempotencia?: String;

  @EncryptionMethod("AES_GCM")
  idUsuario?: String;

  @EncryptionMethod("AES_GCM")
  idModulo?: String;

  @EncryptionMethod("AES_GCM")
  tipoAccion?: AuditAction;

  @EncryptionMethod("AES_GCM")
  descripcion?: String;

  @EncryptionMethod("AES_GCM")
  motivo?: String;

  @EncryptionMethod("AES_GCM")
  resultado?: ReconciliationResult;

  @EncryptionMethod("AES_GCM")
  nombre?: String;

  @EncryptionMethod("AES_GCM")
  apellidoPaterno?: String;

  @EncryptionMethod("AES_GCM")
  apellidoMaterno?: String;

  @EncryptionMethod("AES_GCM")
  datosAnteriores?: AuditDocument;

  @EncryptionMethod("AES_GCM")
  datosActuales?: AuditDocument;

  @EncryptionMethod("AES_GCM")
  datosVerificados?: AuditDocument;
}

/**
 * Metadata marker for handlers that do not have functional request data.
 */
export class EmptyRequestEncryption {}

export class LogbookResponseEncryption {
  @EncryptionMethod("RSA_OAEP")
  resultado?: unknown;
}

export class QueryAuditRequestEncryption {
  @EncryptionMethod("AES_GCM")
  idModulo?: string;

  @EncryptionMethod("AES_GCM")
  fechaInicio?: string;

  @EncryptionMethod("AES_GCM")
  fechaFin?: string;

  @EncryptionMethod("AES_GCM")
  idUsuario?: string;
}
export class LogbookResultEncryption extends LogbookResponseEncryption {}
