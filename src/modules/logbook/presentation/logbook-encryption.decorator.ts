import {
  SetMetadata,
  UseGuards,
  UseInterceptors,
  applyDecorators,
  type Type,
} from "@nestjs/common";
import { KeysGuard } from "@gs/crypto";
import { LogbookEncryptionInterceptor } from "./logbook-encryption.interceptor";

export function UseLogbookEncryption(
  decryptionClass: Type<unknown>,
  encryptionClass: Type<unknown>,
): MethodDecorator & ClassDecorator {
  return applyDecorators(
    UseGuards(KeysGuard),
    SetMetadata("decryptionClass", decryptionClass),
    SetMetadata("encryptionClass", encryptionClass),
    UseInterceptors(LogbookEncryptionInterceptor),
  );
}
