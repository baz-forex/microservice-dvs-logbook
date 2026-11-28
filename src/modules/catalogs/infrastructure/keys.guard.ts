import { ExecutionContext, Injectable } from '@nestjs/common';
import { KeysGuard, KeysService } from '@gs/crypto';
import { HttpCustomException, UnauthorizedCustomException } from '@gs/errors';

const KEYS_REQUEST_ERROR = 'Ocurrió un error al consultar las llaves.';

type KeyMaterialRequest = {
  privateKey?: unknown;
  publicKey?: unknown;
  symmetricKey?: unknown;
  hmacKey?: unknown;
};

@Injectable()
export class CorporateKeysGuard extends KeysGuard {
  constructor(keysService: KeysService) {
    super(keysService);
  }

  override async canActivate(context: ExecutionContext): Promise<boolean> {
    try {
      const result = await super.canActivate(context);
      const request = context.switchToHttp().getRequest<KeyMaterialRequest>();
      const hasKeyMaterial = [
        request.privateKey,
        request.publicKey,
        request.symmetricKey,
        request.hmacKey
      ].every(value => typeof value === 'string' && value.length > 0);

      if (!hasKeyMaterial) throw new UnauthorizedCustomException(KEYS_REQUEST_ERROR);
      return result;
    } catch (error) {
      if (error instanceof HttpCustomException) throw error;
      throw new UnauthorizedCustomException(KEYS_REQUEST_ERROR);
    }
  }
}
