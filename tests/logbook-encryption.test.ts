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
  LogbookResponseEncryption,
  QueryAuditRequestEncryption,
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
    const corporate = {
      intercept: vi.fn(async (context: any, next: { handle: () => any }) =>
        next.handle().pipe(
          map((result: unknown) => {
            responseClass = Reflect.getMetadata(
              "encryptionClass",
              context.getHandler(),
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
    for (const field of ["codigo", "folio", "info", "detalle"]) {
      expect(
        getEncryptionMethod(
          new (responseClass as new () => object)(),
          field,
        ),
      ).toBeUndefined();
    }
  });

  it("round-trips a synthetic encrypted payload without encrypting the envelope", async () => {
    const corporate = new EncryptionInterceptorV2(
      new Reflector(),
      {} as never,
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
    expect((output as any).resultado.secret).toMatch(/^cipher:/);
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
