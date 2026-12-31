import {
  Injectable,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from "@nestjs/common";
import {
  EncryptionInterceptorV2,
  EncryptionMethod,
  getEncryptionMethod,
} from "@gs/crypto";
import { finalize, map } from "rxjs";

type HttpRequest = {
  body?: unknown;
  query?: unknown;
  params?: unknown;
  [key: string]: unknown;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeDecryptedValue(
  value: unknown,
  preserveNumericString = false,
): unknown {
  if (Array.isArray(value)) {
    return value.map((child) => normalizeDecryptedValue(child));
  }
  if (!isRecord(value)) {
    if (typeof value !== "string") return value;
    if (value === "true") return true;
    if (value === "false") return false;
    if (!preserveNumericString && /^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(value)) {
      return Number(value);
    }
    if (value.startsWith("{") || value.startsWith("[")) {
      try {
        return normalizeDecryptedValue(JSON.parse(value) as unknown);
      } catch {
        return value;
      }
    }
    return value;
  }
  return Object.fromEntries(
    Object.entries(value).map(([key, child]) => [
      key,
      normalizeDecryptedValue(child),
    ]),
  );
}

function stringifyFunctionalLeaves(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stringifyFunctionalLeaves);
  if (isRecord(value)) {
    return Object.fromEntries(
      Object.entries(value).map(([key, child]) => [
        key,
        stringifyFunctionalLeaves(child),
      ]),
    );
  }
  if (typeof value === "boolean" || typeof value === "number") {
    return String(value);
  }
  return value;
}

function hasEncryptedMaterial(value: unknown): boolean {
  if (typeof value === "string") {
    return (
      value.startsWith("cipher:") ||
      value.startsWith("enc:") ||
      (value.length >= 24 &&
        value.length % 4 === 0 &&
        /^[A-Za-z0-9+/_-]+={0,2}$/.test(value))
    );
  }
  if (Array.isArray(value)) return value.some(hasEncryptedMaterial);
  if (isRecord(value)) return Object.values(value).some(hasEncryptedMaterial);
  return false;
}

type MetadataChange = {
  target: object;
  key: string;
  previous: unknown;
  metadataKey?: string | symbol;
};

function addNestedMetadata(
  target: object,
  value: unknown,
  changes: MetadataChange[],
  method: Parameters<typeof EncryptionMethod>[0],
): void {
  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      if (typeof item === "string") {
        addMetadata(target, String(index), changes, method);
      } else {
        addNestedMetadata(target, item, changes, method);
      }
    });
    return;
  }
  if (!isRecord(value)) return;
  for (const [key, child] of Object.entries(value)) {
    if (typeof child === "string" || Array.isArray(child)) {
      addMetadata(target, key, changes, method);
    }
    addNestedMetadata(target, child, changes, method);
  }
}

function addMetadata(
  target: object,
  key: string,
  changes: MetadataChange[],
  method: Parameters<typeof EncryptionMethod>[0],
): void {
  const previous = getEncryptionMethod(target, key);
  if (previous === method) return;
  if (previous !== undefined) {
    throw new Error(`Encryption metadata conflict for ${key}`);
  }
  const before = new Set(Reflect.getMetadataKeys(target, key));
  EncryptionMethod(method)(target, key);
  const metadataKey = Reflect.getMetadataKeys(target, key).find(
    (candidate) => !before.has(candidate),
  );
  if (metadataKey === undefined) {
    throw new Error("Unable to register encryption metadata");
  }
  changes.push({ target, key, previous, metadataKey });
}

function restoreMetadata(changes: MetadataChange[]): void {
  for (const { target, key, previous, metadataKey } of changes.reverse()) {
    if (previous === undefined && metadataKey !== undefined) {
      Reflect.deleteMetadata(metadataKey, target, key);
    } else
      EncryptionMethod(previous as Parameters<typeof EncryptionMethod>[0])(
        target,
        key,
      );
  }
}

@Injectable()
export class LogbookEncryptionInterceptor implements NestInterceptor {
  constructor(
    private readonly encryptionInterceptor: EncryptionInterceptorV2,
  ) {}

  async intercept(context: ExecutionContext, next: CallHandler) {
    const request = context.switchToHttp().getRequest<HttpRequest>();
    const body = isRecord(request.body) ? request.body : undefined;
    const handler = context.getHandler();
    const decryptionClass = Reflect.getMetadata("decryptionClass", handler) as
      | (new () => object)
      | undefined;
    const temporarilyRemoved = new Map<string, unknown>();
    const requestMetadataChanges: MetadataChange[] = [];
    const responseMetadataChanges: MetadataChange[] = [];

    // The corporate interceptor must see the original handler metadata. Values
    // explicitly allowed in clear are removed only while it applies the
    // declared policy, then restored before validation and handler execution.
    if (body && decryptionClass) {
      const metadata = new decryptionClass();
      for (const [field, value] of Object.entries(body)) {
        if (
          getEncryptionMethod(metadata, field) !== undefined &&
          !hasEncryptedMaterial(value)
        ) {
          temporarilyRemoved.set(field, value);
          delete body[field];
        } else if (getEncryptionMethod(metadata, field) !== undefined) {
          addNestedMetadata(
            (decryptionClass as new () => object).prototype,
            value,
            requestMetadataChanges,
            "AES_GCM",
          );
        }
      }
    }

    const continueAfterDecryption: CallHandler = {
      handle: () => {
        const currentBody = isRecord(request.body) ? request.body : body;
        if (currentBody) {
          for (const [field, value] of temporarilyRemoved) {
            currentBody[field] = value;
          }
          const requestMetadata = decryptionClass
            ? new decryptionClass()
            : undefined;
          for (const field of Object.keys(currentBody)) {
            const isProtectedScalar =
              typeof currentBody[field] === "string" &&
              requestMetadata !== undefined &&
              getEncryptionMethod(requestMetadata, field) !== undefined;
            currentBody[field] = normalizeDecryptedValue(
              currentBody[field],
              isProtectedScalar,
            );
          }
        }
        const encryptionClass = Reflect.getMetadata(
          "encryptionClass",
          handler,
        ) as (new () => object) | undefined;
        return next.handle().pipe(
          map((result) => {
            const functional =
              isRecord(result) && "resultado" in result
                ? result.resultado
                : undefined;
            if (encryptionClass && functional !== undefined) {
              const encryptedShape = stringifyFunctionalLeaves(functional);
              addNestedMetadata(
                encryptionClass.prototype,
                encryptedShape,
                responseMetadataChanges,
                "RSA_OAEP",
              );
              return isRecord(result)
                ? { ...result, resultado: encryptedShape }
                : result;
            }
            return result;
          }),
        );
      },
    };

    try {
      const encrypted = await this.encryptionInterceptor.intercept(
        context,
        continueAfterDecryption,
      );
      return encrypted.pipe(
        finalize(() => {
          restoreMetadata(responseMetadataChanges);
          restoreMetadata(requestMetadataChanges);
        }),
      );
    } catch (error) {
      if (body) {
        for (const [field, value] of temporarilyRemoved) body[field] = value;
      }
      throw error;
    }
  }
}
