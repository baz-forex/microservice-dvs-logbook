import {
  Injectable,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import { EncryptionInterceptorV2 } from '@gs/crypto';
import { map } from 'rxjs';

const BASE64_CIPHERTEXT = /^[A-Za-z0-9+/_-]+={0,2}$/;

function isCiphertext(value: unknown): value is string {
  return typeof value === 'string'
    && value.length >= 24
    && value.length % 4 === 0
    && BASE64_CIPHERTEXT.test(value);
}

function isBooleanLiteral(value: unknown): value is 'true' | 'false' {
  return value === 'true' || value === 'false';
}

type CatalogRequest = {
  body?: Record<string, unknown>;
};

const RAW_RESULT_KEY = '__catalogRawResult';

/**
 * Adapta el interceptor corporativo al contrato booleano de catálogos.
 *
 * @gs/crypto descifra los valores escalares como cadenas. La carga original se
 * mantiene estricta y solo convierte `activo` cuando el valor recibido era texto cifrado.
 */
@Injectable()
export class CatalogEncryptionInterceptor implements NestInterceptor {
  constructor(
    private readonly encryptionInterceptor: EncryptionInterceptorV2,
  ) {}

  async intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Promise<Awaited<ReturnType<EncryptionInterceptorV2['intercept']>>> {
    const request = context.switchToHttp().getRequest<CatalogRequest>();
    const body = request.body;
    const originalActive = body?.activo;
    const encryptedActive = isCiphertext(originalActive);
    const temporarilyRemoved = typeof originalActive === 'string' && !encryptedActive;

    // Permite que los valores de cadena lleguen sin cambios a la validación del DTO.
    // De lo contrario, la biblioteca criptográfica intentaría descifrar primero
    // una entrada inválida que no está cifrada.
    if (temporarilyRemoved && body) delete body.activo;

    const restoreAndContinue: CallHandler = {
      handle: () => {
        const decryptedActive = request.body?.activo;
        if (request.body && temporarilyRemoved) {
          request.body.activo = originalActive;
        } else if (request.body && encryptedActive && isBooleanLiteral(decryptedActive)) {
          request.body.activo = decryptedActive === 'true';
        }
        return next.handle().pipe(
          map(result => this.isPortalResponse(result) ? result : { [RAW_RESULT_KEY]: result })
        );
      },
    };

    try {
      const encrypted = await this.encryptionInterceptor.intercept(context, restoreAndContinue);
      return encrypted.pipe(
        map(result => this.unwrapRawResult(result))
      );
    } catch (error) {
      if (temporarilyRemoved && request.body) request.body.activo = originalActive;
      throw error;
    }
  }

  private isPortalResponse(value: unknown): boolean {
    if (typeof value !== 'object' || value === null) return false;
    const response = value as Record<string, unknown>;
    return typeof response.codigo === 'string'
      && typeof response.mensaje === 'string'
      && typeof response.folio === 'string';
  }

  private unwrapRawResult(value: unknown): unknown {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) return value;
    const result = value as Record<string, unknown>;
    return RAW_RESULT_KEY in result ? result[RAW_RESULT_KEY] : value;
  }
}
