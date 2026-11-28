import {
  SetMetadata,
  UseGuards,
  UseInterceptors,
  applyDecorators,
  type Type,
} from '@nestjs/common';
import { CatalogEncryptionInterceptor } from './catalog-encryption.interceptor';
import { CorporateKeysGuard } from '../infrastructure/keys.guard';

export function UseCatalogEncryption(
  decryptionClass: Type<unknown>,
  encryptionClass: Type<unknown>,
): MethodDecorator & ClassDecorator {
  return applyDecorators(
    UseGuards(CorporateKeysGuard),
    SetMetadata('decryptionClass', decryptionClass),
    SetMetadata('encryptionClass', encryptionClass),
    UseInterceptors(CatalogEncryptionInterceptor),
  );
}
