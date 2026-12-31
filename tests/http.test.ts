import request from 'supertest';
import {
  constants,
  generateKeyPairSync,
  privateDecrypt
} from 'node:crypto';
import { KeysService } from '@gs/crypto';
import { FailedProxyAuthException, ProxyAuthGuard } from '@gs/proxy';
import { UnauthorizedCustomException } from '@gs/errors';
import { createApplication } from '../src/main';

const syntheticKeys = {
  symmetricKey: Buffer.alloc(32, 7).toString('base64'),
  hmacKey: Buffer.alloc(32, 11).toString('base64')
};

const { publicKey, privateKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' }
} as any);
const publicKeyValue = publicKey
  .replace('-----BEGIN PUBLIC KEY-----', '')
  .replace('-----END PUBLIC KEY-----', '')
  .replace(/\n/g, '')
  .trim();
const privateKeyValue = privateKey
  .replace('-----BEGIN PRIVATE KEY-----', '')
  .replace('-----END PRIVATE KEY-----', '')
  .replace(/\n/g, '')
  .trim();

const originalAllowedConsumers = process.env.LOGBOOK_ALLOWED_CONSUMERS;
beforeAll(() => {
  process.env.LOGBOOK_ALLOWED_CONSUMERS = 'synthetic-logbook-consumer,synthetic-logbook-consumer-b';
});
afterAll(() => {
  if (originalAllowedConsumers === undefined) delete process.env.LOGBOOK_ALLOWED_CONSUMERS;
  else process.env.LOGBOOK_ALLOWED_CONSUMERS = originalAllowedConsumers;
});

const testSecurityOverrides = [
  {
    provide: ProxyAuthGuard,
    useValue: {
      canActivate: vi.fn(async (context: any) => {
        const request = context.switchToHttp().getRequest();
        const token = request.header?.('token') ?? request.headers?.token;
        if (token === 'synthetic-token') return true;
        throw new FailedProxyAuthException();
      })
    }
  },
  {
    provide: KeysService,
    useValue: {
      getKeys: vi.fn(async (request: any) => {
        const access = request.header?.('x-id-acceso') ?? request.headers?.['x-id-acceso'];
        if (access !== 'synthetic-access') {
          throw new UnauthorizedCustomException(
            'El x-id-acceso está expirado o no es válido, favor de solicitar uno nuevo'
          );
        }
        return {
           privateKey: privateKeyValue,
          publicKey: publicKeyValue,
          symmetricKey: syntheticKeys.symmetricKey,
          hmacKey: syntheticKeys.hmacKey,
          accessId: 'synthetic-access'
        };
      })
    }
  }
] as const;

function createTestApplication() {
  vi.spyOn(ProxyAuthGuard.prototype, 'canActivate').mockImplementation(
    testSecurityOverrides[0].useValue.canActivate
  );
  vi.spyOn(KeysService.prototype, 'getKeys').mockImplementation(
    testSecurityOverrides[1].useValue.getKeys
  );
  return createApplication({ securityOverrides: testSecurityOverrides });
}

async function captureStdout<T>(action: () => Promise<T>): Promise<{
  result: T;
  output: string;
}> {
  const writes: string[] = [];
  const write = vi.spyOn(process.stdout, 'write').mockImplementation((chunk: any) => {
    writes.push(String(chunk));
    return true;
  });
  try {
    return {
      result: await action(),
      output: writes.join(' ')
    };
  } finally {
    write.mockRestore();
  }
}

describe('Logbook HTTP smoke', () => {
  it('protects and registers the new internal audit endpoint with idempotency', async () => {
    const { app, config, openApiDocument } = await createTestApplication();
    await app.init();

    expect(openApiDocument.info.version).toBe('1.1.0');
    const internalOperations = Object.entries(openApiDocument.paths)
      .filter(([path]) => path.includes('/interno/eventos-de-auditoria'))
      .flatMap(([path, pathItem]) =>
        Object.entries(pathItem ?? {})
          .filter(([method]) => method !== 'parameters')
          .map(([method, operation]) => ({ path, method, operation }))
      )
      .filter(({ operation }) => typeof operation === 'object' && operation !== null) as Array<{
        path: string;
        method: string;
        operation: {
          parameters?: Array<{ in?: string; name?: string; required?: boolean }>;
        };
      }>;
    expect(internalOperations).toHaveLength(6);
    for (const { operation } of internalOperations) {
      const headerParameters = operation.parameters?.filter(
        (parameter) => parameter.in === 'header'
      ) ?? [];
      for (const name of ['token', 'x-id-acceso', 'x-id-consumidor']) {
        expect(headerParameters).toEqual(expect.arrayContaining([
          expect.objectContaining({ name, required: true })
        ]));
      }
      expect(headerParameters).toEqual(expect.arrayContaining([
        expect.objectContaining({
          name: 'x-id-correlacion',
          required: false
        })
      ]));
    }
    const legacyOperations = Object.entries(openApiDocument.paths)
      .filter(([path]) => path.includes('/api/bitacora'))
      .flatMap(([, pathItem]) =>
        Object.entries(pathItem ?? {})
          .filter(([method]) => method !== 'parameters')
          .map(([, operation]) => operation)
      );
    expect(legacyOperations).toHaveLength(2);
    for (const operation of legacyOperations) {
      expect(operation?.parameters ?? []).not.toEqual(expect.arrayContaining([
        expect.objectContaining({ in: 'header', name: 'x-id-correlacion' })
      ]));
    }

    const logbookOperations = Object.values(openApiDocument.paths)
      .flatMap((pathItem) => Object.values(pathItem ?? {}))
      .filter((operation): operation is NonNullable<typeof operation> =>
        typeof operation === 'object' && operation !== null && 'tags' in operation
        && operation.tags?.includes('Logbook') === true
      );
    expect(logbookOperations.length).toBeGreaterThan(0);
    for (const operation of logbookOperations) {
      expect(operation.security).toContainEqual({
        'proxy-token': [],
        'proxy-access': []
      });
      expect(operation.parameters).toEqual(expect.arrayContaining([
        expect.objectContaining({
          in: 'header',
          name: 'x-id-consumidor',
          required: true
        })
      ]));
    }
    expect(JSON.stringify(openApiDocument)).not.toContain('synthetic-token');
    expect(JSON.stringify(openApiDocument)).not.toContain('synthetic-access');
    expect(JSON.stringify(openApiDocument)).not.toContain('synthetic-private-key');

    const idConsumidor = 'synthetic-logbook-consumer';
    const payload = {
      claveIdempotencia: 'synthetic-key-1',
      idUsuario: 'synthetic-functional-user',
      idModulo: 'TEF/DIVISAS',
      tipoAccion: 'EDITAR',
      descripcion: 'Cambio sintético',
      nombre: 'Synthetic',
      apellidoPaterno: 'Tester',
      datosAnteriores: { active: false },
      datosActuales: { active: true }
    };
    const endpoint = `${config.microservicePath}/interno/eventos-de-auditoria`;

    const { result: created, output: authorizedOutput } = await captureStdout(() =>
      request(app.getHttpServer())
        .post(endpoint)
        .set('token', 'synthetic-token')
        .set('x-id-acceso', 'synthetic-access')
        .set('x-id-consumidor', idConsumidor)
        .set('x-id-correlacion', 'synthetic-correlation-1')
        .send(payload)
        .expect(201)
    );
    expect(authorizedOutput).not.toContain(idConsumidor);
    expect(authorizedOutput).not.toContain('synthetic-token');
    expect(authorizedOutput).not.toContain('synthetic-access');
    expect(authorizedOutput).not.toContain('synthetic-key-1');
    expect(authorizedOutput).not.toContain('Cambio sintético');
    expect(created.body).toMatchObject({
      resultado: { id: expect.stringMatching(/^[A-Za-z0-9+/_-]+=*$/u) }
    });
    expect(created.body.mensaje).toBe('Operación exitosa.');
    expect(created.body.folio).toBe('synthetic-correlation-1');
    expect(created.body).not.toHaveProperty('codigo');
    expect(created.headers['x-id-correlacion']).toBe('synthetic-correlation-1');
    expect(created.headers['x-id-solicitud']).toBeUndefined();
    expect(created.headers['x-id-traza']).toBeUndefined();
    expect(created.headers['x-correlation-id']).toBeUndefined();
    const createdId = created.body.resultado.id;
    const clearCreatedId = privateDecrypt(
      {
        key: `-----BEGIN PRIVATE KEY-----\n${privateKeyValue}\n-----END PRIVATE KEY-----`,
        padding: constants.RSA_PKCS1_OAEP_PADDING,
        oaepHash: 'sha256'
      },
      Buffer.from(createdId, 'base64')
    ).toString('utf8');

    const listed = await request(app.getHttpServer())
      .post(`${config.microservicePath}/api/bitacora`)
      .set('token', 'synthetic-token')
      .set('x-id-acceso', 'synthetic-access')
      .set('x-id-consumidor', idConsumidor)
      .send({ idModulo: 'TEF/DIVISAS' })
      .expect(200);
    expect(listed.headers['x-id-correlacion']).toEqual(expect.any(String));
    expect(listed.headers['x-id-solicitud']).toBeUndefined();
    expect(listed.headers['x-id-traza']).toBeUndefined();
    expect(listed.body).toMatchObject({
      resultado: [
        {
          id: expect.stringMatching(/^[A-Za-z0-9+/_-]+=*$/u),
          idModulo: expect.stringMatching(/^[A-Za-z0-9+/_-]+=*$/u),
          idUsuario: expect.stringMatching(/^[A-Za-z0-9+/_-]+=*$/u),
          nombre: expect.stringMatching(/^[A-Za-z0-9+/_-]+=*$/u),
          apellidoPaterno: expect.stringMatching(/^[A-Za-z0-9+/_-]+=*$/u),
          detalle: expect.stringMatching(/^[A-Za-z0-9+/_-]+=*$/u)
        }
      ]
    });
    expect(listed.body).not.toHaveProperty('codigo');
    expect(listed.body.resultado[0]).not.toHaveProperty('datosAnteriores');
    expect(listed.body.resultado[0]).not.toHaveProperty('datosActuales');

    const individual = await request(app.getHttpServer())
      .get(`${config.microservicePath}/api/bitacora/${clearCreatedId}`)
      .set('token', 'synthetic-token')
      .set('x-id-acceso', 'synthetic-access')
      .set('x-id-consumidor', idConsumidor)
      .expect(200);
    expect(individual.body).toMatchObject({
      resultado: {
        id: expect.stringMatching(/^[A-Za-z0-9+/_-]+=*$/u)
      }
    });
    expect(individual.body.mensaje).toBe('Operación exitosa.');
    expect(individual.body.folio).toEqual(expect.any(String));
    expect(individual.body).not.toHaveProperty('codigo');
    expect(individual.body).not.toHaveProperty('info');
    expect(individual.body).not.toHaveProperty('detalle');

    await request(app.getHttpServer())
      .get(`${config.microservicePath}/api/bitacora/65a160800000000000000009`)
      .set('token', 'synthetic-token')
      .set('x-id-acceso', 'synthetic-access')
      .set('x-id-consumidor', idConsumidor)
      .expect(404);

    await request(app.getHttpServer())
      .get(`${config.microservicePath}/api/bitacora/2024-01-01T10:00:00.000`)
      .set('token', 'synthetic-token')
      .set('x-id-acceso', 'synthetic-access')
      .set('x-id-consumidor', idConsumidor)
      .expect(400);

    await request(app.getHttpServer())
      .post(`${config.microservicePath}/api/bitacora`)
      .set('token', 'synthetic-token')
      .set('x-id-acceso', 'synthetic-access')
      .set('x-id-consumidor', idConsumidor)
      .send({ idModulo: 'TEF/$where' })
      .expect(400);

    const duplicate = await request(app.getHttpServer())
      .post(endpoint)
      .set('token', 'synthetic-token')
      .set('x-id-acceso', 'synthetic-access')
      .set('x-id-consumidor', idConsumidor)
      .send(payload)
      .expect(409);
    expect(duplicate.body).toMatchObject({
      codigo: '409.Portal-Divisas-Configuraciones-Bitacora.409409',
      mensaje: 'El evento ya fue registrado.'
    });

    const differentConsumer = await request(app.getHttpServer())
      .post(endpoint)
      .set('token', 'synthetic-token')
      .set('x-id-acceso', 'synthetic-access')
      .set('x-id-consumidor', 'synthetic-logbook-consumer-b')
      .set('x-id-correlacion', 'synthetic-correlation-other-consumer')
      .send(payload)
      .expect(201);
    expect(differentConsumer.body.resultado.id).toMatch(/^[A-Za-z0-9+/_-]+=*$/u);

    const afterDuplicate = await request(app.getHttpServer())
      .post(`${config.microservicePath}/api/bitacora`)
      .set('token', 'synthetic-token')
      .set('x-id-acceso', 'synthetic-access')
      .set('x-id-consumidor', idConsumidor)
      .send({ idModulo: 'TEF/DIVISAS' })
      .expect(200);
    expect(afterDuplicate.body.resultado).toHaveLength(2);
    expect(new Set(afterDuplicate.body.resultado.map((item: { id: string }) => item.id)).size).toBe(2);

    const rejectedAccess = 'synthetic-rejected-access';
    const { result: rejectedRequest, output: rejectedAccessOutput } = await captureStdout(() =>
      request(app.getHttpServer())
        .post(endpoint)
        .set('token', 'synthetic-token')
        .set('x-id-acceso', rejectedAccess)
        .set('x-id-consumidor', idConsumidor)
        .send({
          ...payload,
          claveIdempotencia: 'synthetic-rejected-access-key',
          idUsuario: 'synthetic-rejected-access-user'
        })
        .expect(401)
    );
    expect(rejectedRequest.body).toMatchObject({
      codigo: expect.stringMatching(/^401\.Portal-Divisas-/u),
      mensaje: expect.any(String)
    });
    expect(JSON.stringify(rejectedRequest.body)).not.toContain(rejectedAccess);
    expect(JSON.stringify(rejectedRequest.body)).not.toContain(idConsumidor);
    expect(rejectedAccessOutput).not.toContain(rejectedAccess);
    expect(rejectedAccessOutput).not.toContain(idConsumidor);

    const afterRejectedAccess = await request(app.getHttpServer())
      .post(`${config.microservicePath}/api/bitacora`)
      .set('token', 'synthetic-token')
      .set('x-id-acceso', 'synthetic-access')
      .set('x-id-consumidor', idConsumidor)
      .send({ idModulo: 'TEF/DIVISAS' })
      .expect(200);
    expect(afterRejectedAccess.body.resultado).toHaveLength(2);
    expect(afterRejectedAccess.body.resultado).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ idUsuario: 'synthetic-rejected-access-user' })
      ])
    );

    const invalid = await request(app.getHttpServer())
      .post(endpoint)
      .set('token', 'synthetic-token')
      .set('x-id-acceso', 'synthetic-access')
      .set('x-id-consumidor', idConsumidor)
      .send({ ...payload, unexpected: true })
      .expect(400);
    expect(invalid.body).toMatchObject({
      codigo: '400.Portal-Divisas-Configuraciones-Bitacora.400400',
      mensaje: 'Petición no válida.'
    });
    expect(invalid.body.detalle).toEqual(expect.arrayContaining([
      expect.stringContaining('unexpected')
    ]));

    const malicious = await request(app.getHttpServer())
      .post(endpoint)
      .set('token', 'synthetic-token')
      .set('x-id-acceso', 'synthetic-access')
      .set('x-id-consumidor', idConsumidor)
      .send({ ...payload, datosActuales: { $where: 'synthetic' } })
      .expect(400);
    expect(malicious.body).toMatchObject({
      codigo: '400.Portal-Divisas-Configuraciones-Bitacora.400400',
      mensaje: 'Petición no válida.'
    });

    const invalidIdentifier = await request(app.getHttpServer())
      .post(endpoint)
      .set('token', 'synthetic-token')
      .set('x-id-acceso', 'synthetic-access')
      .set('x-id-consumidor', idConsumidor)
      .send({ ...payload, idCorrelacion: 'consumer-supplied-correlation' })
      .expect(400);
    expect(invalidIdentifier.body).toMatchObject({
      codigo: '400.Portal-Divisas-Configuraciones-Bitacora.400400',
      mensaje: 'Petición no válida.'
    });

    const legacyCorrelation = await request(app.getHttpServer())
      .post(`${config.microservicePath}/api/bitacora`)
      .set('token', 'synthetic-token')
      .set('x-id-acceso', 'synthetic-access')
      .set('x-id-consumidor', idConsumidor)
      .set('x-correlation-id', 'synthetic-legacy-correlation')
      .set('x-id-solicitud', 'synthetic-legacy-request')
      .set('x-id-traza', 'synthetic-legacy-trace')
      .send({ idModulo: 'TEF/DIVISAS' })
      .expect(200);
    expect(legacyCorrelation.headers['x-id-correlacion']).toEqual(expect.any(String));
    expect(legacyCorrelation.headers['x-id-correlacion']).not.toBe('synthetic-legacy-correlation');
    expect(legacyCorrelation.headers['x-correlation-id']).toBeUndefined();
    expect(legacyCorrelation.headers['x-id-solicitud']).toBeUndefined();
    expect(legacyCorrelation.headers['x-id-traza']).toBeUndefined();

    await request(app.getHttpServer())
      .post(endpoint)
      .set('token', 'synthetic-token')
      .set('x-id-acceso', 'synthetic-access')
      .set('consumerId', idConsumidor)
      .send(payload)
      .expect(403);

    await request(app.getHttpServer())
      .post(endpoint)
      .set('x-id-consumidor', idConsumidor)
      .send(payload)
      .expect(401);

    await app.close();
  });

  it('exercises every coordinated route with the closed-by-default status', async () => {
    const previousCoordinationEnabled = process.env.LOGBOOK_COORDINATION_ENABLED;
    process.env.LOGBOOK_COORDINATION_ENABLED = 'false';
    const { app, config } = await createTestApplication();
    await app.init();
    const headers = {
      token: 'synthetic-token',
      'x-id-acceso': 'synthetic-access',
      'x-id-consumidor': 'synthetic-logbook-consumer',
      'x-id-correlacion': 'synthetic-coordination-correlation'
    };
    const routes = [
      {
        method: 'post' as const,
        path: '/interno/eventos-de-auditoria/preparar',
        body: {
          idOperacion: 'synthetic-operation',
          claveIdempotencia: 'synthetic-coordination-key',
          idModulo: 'TEF/DIVISAS',
          idUsuario: 'synthetic-user',
          tipoAccion: 'EDITAR',
          descripcionAccion: 'Cambio sintético'
        }
      },
      {
        method: 'post' as const,
        path: '/interno/eventos-de-auditoria/confirmar',
        body: { claveIdempotencia: 'synthetic-coordination-key' }
      },
      {
        method: 'post' as const,
        path: '/interno/eventos-de-auditoria/cancelar',
        body: {
          claveIdempotencia: 'synthetic-coordination-key',
          motivo: 'CAMBIO_NO_APLICADO'
        }
      },
      {
        method: 'get' as const,
        path: '/interno/eventos-de-auditoria/synthetic-coordination-key'
      },
      {
        method: 'post' as const,
        path: '/interno/eventos-de-auditoria/reconciliacion',
        body: {
          claveIdempotencia: 'synthetic-coordination-key',
          resultado: 'DESCONOCIDO'
        }
      }
    ];

    try {
      for (const route of routes) {
        const httpRequest = request(app.getHttpServer())[route.method](
          `${config.microservicePath}${route.path}`,
        );
        for (const [name, value] of Object.entries(headers)) {
          httpRequest.set(name, value);
        }
        if (route.body) httpRequest.send(route.body);
        const response = await httpRequest.expect(503);
        expect(response.body).toMatchObject({
          codigo: '503.Portal-Divisas-Configuraciones-Bitacora.503503',
          mensaje: expect.any(String),
          folio: 'synthetic-coordination-correlation'
        });
        expect(response.body).not.toHaveProperty('resultado');
        expect(response.headers['x-id-correlacion']).toBe(
          'synthetic-coordination-correlation',
        );
      }
    } finally {
      await app.close();
      if (previousCoordinationEnabled === undefined) {
        delete process.env.LOGBOOK_COORDINATION_ENABLED;
      } else {
        process.env.LOGBOOK_COORDINATION_ENABLED = previousCoordinationEnabled;
      }
    }
  });

  it('uses configured corporate header names in the generated OpenAPI document', async () => {
    const originalProxyHeaderName = process.env.PROXY_HEADER_NAME;
    const originalSecurityHeaderName = process.env.SECURITY_HEADER_NAME;
    const proxyHeaderName = 'x-synthetic-proxy-token';
    const securityHeaderName = 'x-synthetic-security-access';
    let app: Awaited<ReturnType<typeof createTestApplication>>['app'] | undefined;

    try {
      process.env.PROXY_HEADER_NAME = proxyHeaderName;
      process.env.SECURITY_HEADER_NAME = securityHeaderName;

      const application = await createTestApplication();
      app = application.app;
      await app.init();

      const { openApiDocument } = application;
      expect(openApiDocument.components?.securitySchemes).toMatchObject({
        'proxy-token': {
          type: 'apiKey',
          in: 'header',
          name: proxyHeaderName
        },
        'proxy-access': {
          type: 'apiKey',
          in: 'header',
          name: securityHeaderName
        }
      });
      expect(openApiDocument.components?.schemas?.ReconcileAuditDto).toMatchObject({
        properties: {
          resultado: {
            enum: ['APLICADO', 'NO_APLICADO', 'DESCONOCIDO', 'INCONSISTENTE']
          }
        }
      });

      const logbookOperations = Object.values(openApiDocument.paths)
        .flatMap((pathItem) => Object.values(pathItem ?? {}))
        .filter((operation): operation is NonNullable<typeof operation> =>
          typeof operation === 'object' && operation !== null && 'tags' in operation
          && operation.tags?.includes('Logbook') === true
        );
      expect(logbookOperations.length).toBeGreaterThan(0);
      for (const operation of logbookOperations) {
        expect(operation.security).toContainEqual({
          'proxy-token': [],
          'proxy-access': []
        });
        expect(operation.parameters).toEqual(expect.arrayContaining([
          expect.objectContaining({
            in: 'header',
            name: proxyHeaderName,
            required: true,
            schema: { type: 'string' }
          }),
          expect.objectContaining({
            in: 'header',
            name: securityHeaderName,
            required: true,
            schema: { type: 'string' }
          }),
          expect.objectContaining({
            in: 'header',
            name: 'x-id-consumidor',
            required: true
          })
        ]));
        expect(operation.parameters?.filter((parameter: { in?: string; name?: string }) =>
          parameter.in === 'header'
          && (parameter.name === proxyHeaderName || parameter.name === securityHeaderName)
        )).toHaveLength(2);
      }
    } finally {
      try {
        if (app) await app.close();
      } finally {
        if (originalProxyHeaderName === undefined) delete process.env.PROXY_HEADER_NAME;
        else process.env.PROXY_HEADER_NAME = originalProxyHeaderName;
        if (originalSecurityHeaderName === undefined) delete process.env.SECURITY_HEADER_NAME;
        else process.env.SECURITY_HEADER_NAME = originalSecurityHeaderName;
      }
    }
  });

  it('rejects an authenticated but unregistered internal consumer', async () => {
    const { app, config } = await createTestApplication();
    await app.init();

    const endpoint = `${config.microservicePath}/interno/eventos-de-auditoria`;
    const rejectedConsumerId = 'synthetic-unregistered-consumer';
    const { output: rejectedOutput } = await captureStdout(() =>
      request(app.getHttpServer())
        .post(endpoint)
        .set('token', 'synthetic-token')
        .set('x-id-acceso', 'synthetic-access')
        .set('x-id-consumidor', rejectedConsumerId)
        .set('x-id-correlacion', 'synthetic-correlation-unauthorized')
        .send({
          claveIdempotencia: 'unauthorized-key',
          idUsuario: 'synthetic-user',
          idModulo: 'TEF/DIVISAS',
          tipoAccion: 'REGISTRAR',
          descripcion: 'No debe persistir'
        })
        .expect(403)
    );
    expect(rejectedOutput).not.toContain(rejectedConsumerId);

    await app.close();
  });
});
