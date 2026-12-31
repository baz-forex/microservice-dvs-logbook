import "reflect-metadata";
import { firstValueFrom, map, of } from "rxjs";
import { EncryptionInterceptorV2, KeysGuard, getEncryptionMethod } from "@gs/crypto";
import { Reflector } from "@nestjs/core";
import { ConfigService } from "@nestjs/config";
import { LogbookController } from "../src/modules/logbook/presentation/logbook.controller";
import { LogbookEncryptionInterceptor } from "../src/modules/logbook/presentation/logbook-encryption.interceptor";
import { UseLogbookEncryption } from "../src/modules/logbook/presentation/logbook-encryption.decorator";
import {
  CoordinationRequestEncryption,
  EmptyRequestEncryption,
  LogbookResponseEncryption,
  QueryAuditRequestEncryption,
  RegisterAuditRequestEncryption,
} from "../src/modules/logbook/presentation/logbook-crypto.dto";

describe("logbook custom encryption composition", () => {
  it("declares corporate key guard and request/response metadata on every handler", () => {
    const handlers = [
      LogbookController.prototype.registerAuditEvent,
      LogbookController.prototype.queryAuditEvents,
      LogbookController.prototype.getAuditEvent,
      LogbookController.prototype.prepareAudit,
      LogbookController.prototype.confirmAudit,
      LogbookController.prototype.cancelAudit,
      LogbookController.prototype.getAuditCoordination,
      LogbookController.prototype.reconcileAudit,
    ];

    for (const handler of handlers) {
      expect(Reflect.getMetadata("__guards__", handler)).toContain(KeysGuard);
      expect(Reflect.getMetadata("decryptionClass", handler)).toBeDefined();
      expect(Reflect.getMetadata("encryptionClass", handler)).toBeDefined();
    }
  });

  it("keeps functional metadata separate from the public envelope", () => {
    expect(
      getEncryptionMethod(
        new CoordinationRequestEncryption(),
        "datosAnteriores",
      ),
    ).toBe("AES_GCM");
    expect(
      getEncryptionMethod(new LogbookResponseEncryption(), "mensaje"),
    ).toBeUndefined();
    expect(
      getEncryptionMethod(new LogbookResponseEncryption(), "folio"),
    ).toBeUndefined();
    expect(
      getEncryptionMethod(new QueryAuditRequestEncryption(), "idModulo"),
    ).toBe("AES_GCM");
    expect(
      getEncryptionMethod(new QueryAuditRequestEncryption(), "fechaInicio"),
    ).toBe("AES_GCM");
    expect(
      getEncryptionMethod(new QueryAuditRequestEncryption(), "fechaFin"),
    ).toBe("AES_GCM");
    expect(
      getEncryptionMethod(new QueryAuditRequestEncryption(), "idUsuario"),
    ).toBe("AES_GCM");
    expect(
      getEncryptionMethod(new RegisterAuditRequestEncryption(), "datosAnteriores"),
    ).toBe("AES_GCM");
    expect(
      getEncryptionMethod(new RegisterAuditRequestEncryption(), "datosActuales"),
    ).toBe("AES_GCM");
    expect(
      getEncryptionMethod(new CoordinationRequestEncryption(), "datosVerificados"),
    ).toBe("AES_GCM");
    expect(
      getEncryptionMethod(new LogbookResponseEncryption(), "resultado"),
    ).toBe("RSA_OAEP");
  });

  it("uses empty request metadata for the coordination lookup without a body", () => {
    expect(
      Reflect.getMetadata(
        "decryptionClass",
        LogbookController.prototype.getAuditCoordination,
      ),
    ).toBe(EmptyRequestEncryption);
  });

  it("delegates with the original handler metadata", async () => {
    const corporate = {
      intercept: vi.fn(async (context: any, next: { handle: () => any }) => {
        expect(context.getHandler()).toBe(LogbookController.prototype.queryAuditEvents);
        expect(Reflect.getMetadata("decryptionClass", context.getHandler())).toBe(
          QueryAuditRequestEncryption,
        );
        return next.handle();
      }),
    } as unknown as EncryptionInterceptorV2;
    const interceptor = new LogbookEncryptionInterceptor(corporate);
    const request = { body: { datosAnteriores: { active: false } } };
    const result = await firstValueFrom(
      await interceptor.intercept(
        {
          switchToHttp: () => ({ getRequest: () => request }),
          getHandler: () => LogbookController.prototype.queryAuditEvents,
        } as never,
        { handle: () => of({ id: "synthetic-id" }) },
      ),
    );

    expect(result).toEqual({ id: "synthetic-id" });
    expect(corporate.intercept).toHaveBeenCalledOnce();
  });

  it("preserves scalar and nested JSON types after the synthetic request round-trip", async () => {
    const request = {
      body: {
        datosAnteriores: {
          text: "cipher:text",
          booleanValue: "cipher:boolean",
          numberValue: "cipher:number",
          arrayValue: ["cipher:item"],
          objectValue: "cipher:object",
        },
      },
    };
    const corporate = {
      intercept: vi.fn(async (_context: unknown, next: { handle: () => any }) => {
        request.body.datosAnteriores = {
          text: "plain",
          booleanValue: "true",
          numberValue: "42",
          arrayValue: ["plain-item"],
          objectValue: '{"nested":true}',
        };
        return next.handle();
      }),
    } as unknown as EncryptionInterceptorV2;
    const interceptor = new LogbookEncryptionInterceptor(corporate);

    const result = await firstValueFrom(
      await interceptor.intercept(
        {
          switchToHttp: () => ({ getRequest: () => request }),
          getHandler: () => LogbookController.prototype.registerAuditEvent,
        } as never,
        { handle: () => of(request.body.datosAnteriores) },
      ),
    );

    expect(result).toEqual({
      text: "plain",
      booleanValue: true,
      numberValue: 42,
      arrayValue: ["plain-item"],
      objectValue: { nested: true },
    });
  });

  it("decrypts every protected AuditQueryDto property before the handler", async () => {
    const request = {
      body: {
        idModulo: "cipher:module",
        fechaInicio: "cipher:start",
        fechaFin: "cipher:end",
        idUsuario: "cipher:user",
      },
    };
    const corporate = {
      intercept: vi.fn(async (_context: unknown, next: { handle: () => any }) => {
        request.body = {
          idModulo: "module",
          fechaInicio: "2026-01-01",
          fechaFin: "2026-01-31",
          idUsuario: "user",
        };
        return next.handle();
      }),
    } as unknown as EncryptionInterceptorV2;
    const interceptor = new LogbookEncryptionInterceptor(corporate);
    const next = {
      handle: vi.fn(() => of({ received: { ...request.body } })),
    };

    const result = await firstValueFrom(
      await interceptor.intercept(
        {
          switchToHttp: () => ({ getRequest: () => request }),
          getHandler: () => LogbookController.prototype.queryAuditEvents,
        } as never,
        next,
      ),
    );

    expect(next.handle).toHaveBeenCalledOnce();
    expect(result).toEqual({
      received: {
        idModulo: "module",
        fechaInicio: "2026-01-01",
        fechaFin: "2026-01-31",
        idUsuario: "user",
      },
    });
  });

  it("preserves numeric-looking protected identifiers as strings", async () => {
    const request = {
      body: {
        idUsuario: "cipher:user",
      },
    };
    const corporate = {
      intercept: vi.fn(async (_context: unknown, next: { handle: () => any }) => {
        request.body.idUsuario = "200028";
        return next.handle();
      }),
    } as unknown as EncryptionInterceptorV2;
    const interceptor = new LogbookEncryptionInterceptor(corporate);
    const next = {
      handle: vi.fn(() => of({ received: { ...request.body } })),
    };

    const result = await firstValueFrom(
      await interceptor.intercept(
        {
          switchToHttp: () => ({ getRequest: () => request }),
          getHandler: () => LogbookController.prototype.registerAuditEvent,
        } as never,
        next,
      ),
    );

    expect(result).toEqual({ received: { idUsuario: "200028" } });
  });

  it("does not execute the handler when corporate decryption fails", async () => {
    const corporate = {
      intercept: vi.fn().mockRejectedValue(new Error("synthetic crypto failure")),
    } as unknown as EncryptionInterceptorV2;
    const next = { handle: vi.fn(() => of({ secret: "clear" })) };
    const interceptor = new LogbookEncryptionInterceptor(corporate);

    await expect(
      interceptor.intercept(
        {
          switchToHttp: () => ({
            getRequest: () => ({
              body: { datosAnteriores: { secret: "cipher:invalid" } },
            }),
          }),
          getHandler: () => LogbookController.prototype.registerAuditEvent,
        } as never,
        next,
      ),
    ).rejects.toThrow("synthetic crypto failure");
    expect(next.handle).not.toHaveBeenCalled();
  });

  it("adds encryption metadata only to functional response leaves", async () => {
    let responseClass: unknown;
    let nestedMethod: unknown;
    const corporate = {
      intercept: vi.fn(async (context: any, next: { handle: () => any }) =>
        next.handle().pipe(
          map((result: unknown) => {
            responseClass = Reflect.getMetadata(
              "encryptionClass",
              context.getHandler(),
            );
            nestedMethod = getEncryptionMethod(
              new (responseClass as new () => object)(),
              "secret",
            );
            return result;
          }),
        ),
      ),
    } as unknown as EncryptionInterceptorV2;
    const interceptor = new LogbookEncryptionInterceptor(corporate);

    await firstValueFrom(
      await interceptor.intercept(
        {
          switchToHttp: () => ({
            getRequest: () => ({
              body: { datosAnteriores: { secret: "cipher:request" } },
            }),
          }),
          getHandler: () => LogbookController.prototype.registerAuditEvent,
        } as never,
        {
          handle: () =>
            of({
              mensaje: "Operación exitosa.",
              folio: "synthetic-correlation",
              resultado: { secret: "clear-result" },
            }),
        },
      ),
    );

    expect(responseClass).toBe(LogbookResponseEncryption);
    expect(
      getEncryptionMethod(
        new (responseClass as new () => object)(),
        "mensaje",
      ),
    ).toBeUndefined();
    expect(
      getEncryptionMethod(
        new LogbookResponseEncryption(),
        "resultado",
      ),
    ).toBe("RSA_OAEP");
    expect(nestedMethod).toBe("RSA_OAEP");
    for (const field of ["codigo", "folio", "info", "detalle"]) {
      expect(
        getEncryptionMethod(
          new (responseClass as new () => object)(),
          field,
        ),
      ).toBeUndefined();
    }
  });

  it("uses RSA_OAEP for nested objects and arrays without changing their shape", async () => {
    const seenMethods: unknown[] = [];
    const corporate = {
      intercept: vi.fn(async (context: any, next: { handle: () => any }) =>
        next.handle().pipe(
          map((result: unknown) => {
            const responseClass = Reflect.getMetadata(
              "encryptionClass",
              context.getHandler(),
            ) as new () => object;
            const metadata = new responseClass();
            for (const field of ["name", "active", "code"]) {
              seenMethods.push(getEncryptionMethod(metadata, field));
            }
            return result;
          }),
        ),
      ),
    } as unknown as EncryptionInterceptorV2;
    const interceptor = new LogbookEncryptionInterceptor(corporate);

    const output = await firstValueFrom(
      await interceptor.intercept(
        {
          switchToHttp: () => ({ getRequest: () => ({ body: {} }) }),
          getHandler: () => LogbookController.prototype.queryAuditEvents,
        } as never,
        {
          handle: () =>
            of({
              mensaje: "Operación exitosa.",
              folio: "synthetic-correlation",
              resultado: [
                { name: "clear-name", active: true },
                { code: "clear-code" },
              ],
            }),
        },
      ),
    );

    expect(output).toMatchObject({
      mensaje: "Operación exitosa.",
      resultado: [
        { name: "clear-name", active: "true" },
        { code: "clear-code" },
      ],
    });
    expect(seenMethods).toEqual(["RSA_OAEP", "RSA_OAEP", "RSA_OAEP"]);
  });

  it("normalizes the individual legacy lookup before encryption", async () => {
    const getAuditEventUseCase = {
      execute: vi.fn(async () => ({
        status: 200,
        result: {
          id: "65a160800000000000000001",
          identity: {
            userId: "synthetic-user",
            firstName: "Synthetic",
          },
          moduleId: "TEF/DIVISAS",
          action: "EDITAR",
          description: "Cambio sintético",
          hasDetails: true,
          previousState: { active: false },
          currentState: { active: true },
        },
      })),
    };
    const controller = new LogbookController(
      {} as never,
      {} as never,
      getAuditEventUseCase as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );

    const output = await controller.getAuditEvent("65a160800000000000000001");

    expect(output).toMatchObject({
      mensaje: "Operación exitosa.",
      folio: expect.any(String),
      resultado: {
        id: "65a160800000000000000001",
        datosAnteriores: { active: false },
        datosActuales: { active: true },
      },
    });
    expect(output).not.toHaveProperty("codigo");
  });

  it("round-trips a synthetic encrypted payload without encrypting the envelope", async () => {
    const corporate = new EncryptionInterceptorV2(
      new Reflector(),
      {
        encrypt: vi.fn((_key: string, value: string) => Buffer.from(value)),
        decryptValue: vi.fn((_key: string, value: string) => value),
      } as never,
      {} as never,
      {
        encrypt: vi.fn((_key: string, value: string) => `cipher:${value}`),
        decrypt: vi.fn((_key: string, value: string) => `plain:${value}`),
      } as never,
      {} as never,
      new ConfigService(),
    );
    const request = {
      body: {
        datosAnteriores: {
          nested: "cipher:request-value",
          values: ["cipher:request-array-value"],
        },
      },
      symmetricKey: "synthetic-symmetric-key",
      hmacKey: "synthetic-hmac-key",
    };
    const interceptor = new LogbookEncryptionInterceptor(corporate);

    const output = await firstValueFrom(
      await interceptor.intercept(
      {
        switchToHttp: () => ({ getRequest: () => request }),
        getHandler: () => LogbookController.prototype.registerAuditEvent,
      } as never,
        {
          handle: () =>
            of({
              codigo: "201.Portal-Divisas-Configuraciones-Bitacora.201201",
              mensaje: "Operación exitosa.",
              folio: "synthetic-correlation",
              resultado: { secret: "plain-result" },
            }),
        },
      ),
    );

    expect(output).toMatchObject({
      codigo: "201.Portal-Divisas-Configuraciones-Bitacora.201201",
      mensaje: "Operación exitosa.",
      folio: "synthetic-correlation",
    });
    expect((output as any).resultado.secret).toMatch(/^[A-Za-z0-9+/]+=*$/u);
    expect((output as any).codigo).not.toMatch(/^cipher:/);
    expect(request.body.datosAnteriores.nested).toBe("plain:cipher:request-value");
  });

  it("composes the custom decorator without duplicating consumer authorization", () => {
    class TestController {
      handler(): void {}
    }
    UseLogbookEncryption(
      CoordinationRequestEncryption,
      LogbookResponseEncryption,
    )(TestController.prototype, "handler", Object.getOwnPropertyDescriptor(
      TestController.prototype,
      "handler",
    ) as PropertyDescriptor);

    expect(Reflect.getMetadata("__guards__", TestController.prototype.handler))
      .toEqual([KeysGuard]);
    expect(
      Reflect.getMetadata("__interceptors__", TestController.prototype.handler),
    ).toHaveLength(1);
  });
});
