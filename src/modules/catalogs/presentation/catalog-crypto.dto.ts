import { EncryptionMethod } from "@gs/crypto";

const EncryptedField = (target: object, propertyKey: string) => {
  EncryptionMethod("RSA_OAEP")(target, propertyKey);
};

/**
 * Campos protegidos por el contrato de catálogos. Los metadatos del envelope
 * se omiten intencionalmente para que el estado y la información de correlación
 * de Portal-Divisas permanezcan legibles.
 */
export class CatalogRequestEncryption {
  @EncryptionMethod("AES_GCM")
  id?: string;

  @EncryptionMethod("AES_GCM")
  _id?: string;

  @EncryptionMethod("AES_GCM")
  descripcion?: string;

  @EncryptionMethod("AES_GCM")
  activo?: boolean;
}

export class CatalogResponseEncryption {
  @EncryptedField
  id?: string;

  @EncryptedField
  _id?: string;

  @EncryptedField
  descripcion?: string;

  @EncryptedField
  id_cliente_amigo?: string;

  @EncryptedField
  codigoDivisa?: string;

  @EncryptedField
  idTipoOperacion?: string;

  @EncryptedField
  idBitacoraAlta?: string;
}
