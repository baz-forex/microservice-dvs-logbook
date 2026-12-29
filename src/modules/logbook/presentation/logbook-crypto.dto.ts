import { EncryptionMethod } from "@gs/crypto";
import type { AuditDocument } from "../domain/audit-event";

const EncryptedField = (target: object, propertyKey: string) => {
  EncryptionMethod("RSA_OAEP")(target, propertyKey);
};

/**
 * Presentation metadata for fields whose content belongs to the audit payload.
 * The envelope is intentionally absent from every metadata class.
 */
export class LogbookRequestEncryption {
  @EncryptionMethod("AES_GCM")
  datosAnteriores?: AuditDocument;

  @EncryptionMethod("AES_GCM")
  datosActuales?: AuditDocument;

  @EncryptionMethod("AES_GCM")
  datosVerificados?: AuditDocument;

  @EncryptionMethod("AES_GCM")
  resultado?: string;
}

export class LogbookResponseEncryption {
  @EncryptedField
  resultado?: unknown;
}

export class RegisterAuditRequestEncryption extends LogbookRequestEncryption {}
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
export class CoordinationRequestEncryption extends LogbookRequestEncryption {}
export class LogbookResultEncryption extends LogbookResponseEncryption {}
