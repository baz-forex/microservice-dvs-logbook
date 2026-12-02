import request from 'supertest';
import { generateKeyPairSync } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import { HMACService, SymmetricGCMcryptoService } from '@gs/crypto';
import { KeysService } from '@gs/crypto';
import { FailedProxyAuthException, ProxyAuthGuard } from '@gs/proxy';
import { UnauthorizedCustomException } from '@gs/errors';
import { createApplication } from '../src/main';
import { KeysGuard } from '@gs/crypto';
import { CacheService } from '../src/common/cache.service';
import { MetricsSink } from '../src/common/metrics';
import { sanitizeForLogging } from '../src/common/http-logger';

const syntheticKeys = {
  symmetricKey: Buffer.alloc(32, 7).toString('base64'),
  hmacKey: Buffer.alloc(32, 11).toString('base64')
};

const { publicKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' }
} as any);
const publicKeyValue = publicKey
  .replace('-----BEGIN PUBLIC KEY-----', '')
  .replace('-----END PUBLIC KEY-----', '')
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
          privateKey: 'synthetic-private-key',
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

function encrypt(value: string, field: string): string {
  const hmac = new HMACService(new ConfigService({
    hmacEncryption: { key: Buffer.alloc(32, 3).toString('base64') }
  }));
  return new SymmetricGCMcryptoService(hmac).encrypt(
    syntheticKeys.symmetricKey,
    value,
    syntheticKeys.hmacKey,
    field,
    'AES_GCM'
  );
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

describe('Catalogos HTTP smoke', () => {
  it('exposes versioned health/status and protects catalog routes', async () => {
    const { app, config } = await createTestApplication();
    await app.init();
    expect(app.get(KeysGuard)).toBeInstanceOf(KeysGuard);
    expect(app.get(CacheService)).toBeInstanceOf(CacheService);
    const configService = app.get(ConfigService);
    expect(configService.get('server.port')).toBe(config.port);
    expect(configService.get('headers.token')).toBe(config.tokenHeader);
    const basePath = config.microservicePath;
    const health = await request(app.getHttpServer())
      .get(`${basePath}/health`)
      .set('x-request-id', 'http-correlation')
      .expect(200);
    expect(health.body).toMatchObject({
      codigo: '200.Portal-Divisas.200',
      mensaje: 'Operación exitosa.',
      folio: 'http-correlation',
      resultado: 'Ok'
    });
    expect(health.headers['x-correlation-id']).toBe('http-correlation');
    expect(health.headers['x-request-id']).toBe('http-correlation');
    expect(sanitizeForLogging({
      token: 'synthetic-token',
      password: 'synthetic-password',
      authorization: 'synthetic-authorization'
    })).not.toEqual(expect.objectContaining({
      token: 'synthetic-token',
      password: 'synthetic-password',
      authorization: 'synthetic-authorization'
    }));
    const writes: string[] = [];
    const write = vi.spyOn(process.stdout, 'write').mockImplementation((chunk: any) => {
      writes.push(String(chunk));
      return true;
    });
    try {
      await request(app.getHttpServer())
        .get(`${basePath}/api/catalogos/divisas`)
        .set('token', 'synthetic-token')
        .set('x-id-acceso', 'synthetic-access')
        .expect(404);
    } finally {
      write.mockRestore();
    }
    expect(writes.join(' ')).not.toContain('synthetic-token');
    expect(writes.join(' ')).not.toContain('synthetic-access');
    expect(app.get(MetricsSink).snapshot()).toEqual(expect.arrayContaining([
      expect.objectContaining({
        correlationId: 'http-correlation',
        requestId: 'http-correlation'
      })
    ]));
    await request(app.getHttpServer())
      .get(`${basePath}/status`)
      .expect(200)
      .expect(({ body }) => {
        expect(body).toMatchObject({
          codigo: '200.Portal-Divisas.200',
          mensaje: 'Operación exitosa.',
          resultado: {}
        });
      });
    await request(app.getHttpServer()).get(`${basePath}/readiness`).expect(404);
    const unauthorized = await request(app.getHttpServer()).get(`${basePath}/api/catalogos/divisas`).expect(401);
    expect(unauthorized.headers['x-codigo']).toBe('401.Portal-Divisas-Configuraciones-Catalogos.401401');
    expect(unauthorized.body.detalle).toEqual(expect.any(Array));
    const missingAccess = await request(app.getHttpServer()).get(`${basePath}/api/catalogos/divisas`).set('token', 'synthetic-token').expect(401);
    expect(missingAccess.headers['x-codigo']).toBe('401.Portal-Divisas-Configuraciones-Catalogos.401401');
    expect(missingAccess.body.detalle).toEqual([
      'El x-id-acceso está expirado o no es válido, favor de solicitar uno nuevo'
    ]);
    const notFound = await request(app.getHttpServer()).get(`${basePath}/api/catalogos/divisas`).set('token', 'synthetic-token').set('x-id-acceso', 'synthetic-access').expect(404);
    expect(notFound.body).toMatchObject({
      codigo: '404.Portal-Divisas.404',
      mensaje: 'No existe información.'
    });
    expect(notFound.body).not.toHaveProperty('detalle');
    await request(app.getHttpServer()).get(`${basePath}/api/tef/catOperaciones`).set('token', 'synthetic-token').set('x-id-acceso', 'synthetic-access').expect(404);
    const invalid = await request(app.getHttpServer())
      .put(`${basePath}/api/catalogos/divisas`)
      .set('token', 'synthetic-token')
      .set('x-id-acceso', 'synthetic-access')
      .send({ activo: encrypt('yes', 'activo'), unexpected: true })
      .expect(400);
    expect(invalid.body).toMatchObject({
      codigo: '400.Portal-Divisas.400',
      mensaje: 'Petición no válida.'
    });
    expect(invalid.body).not.toHaveProperty('detalle');
    expect(invalid.body.detalles).toEqual(expect.arrayContaining([
      expect.stringContaining('activo'),
      expect.stringContaining('unexpected')
    ]));
    const docs = await request(app.getHttpServer()).get(`${basePath}/swagger-json`).expect(200);
    const catalogPaths = Object.keys(docs.body.paths).filter((route: string) => route.startsWith(`${basePath}/api/catalogos/`));
    expect(catalogPaths).toHaveLength(13);
    expect(catalogPaths.reduce((count: number, route: string) => count + Object.keys(docs.body.paths[route]).length, 0)).toBe(14);
    expect(Object.keys(docs.body.paths).some((route: string) => route.includes(`${basePath}/api/tef/`))).toBe(false);
    const logbookOperations = [
      docs.body.paths[`${basePath}/interno/eventos-de-auditoria`]?.post,
      docs.body.paths[`${basePath}/api/bitacora`]?.post,
      docs.body.paths[`${basePath}/api/bitacora/{idBitacora}`]?.get
    ];
    for (const operation of logbookOperations) {
      expect(operation?.parameters).toEqual(expect.arrayContaining([
        expect.objectContaining({
          in: 'header',
          name: 'consumerId',
          required: true
        })
      ]));
    }
    await app.close();
  });

  it('decrypts an encrypted currency registration payload', async () => {
    const { app, config } = await createTestApplication();
    await app.init();

    const result = await request(app.getHttpServer())
      .post(`${config.microservicePath}/api/catalogos/divisas/registrar`)
      .set('token', 'synthetic-token')
      .set('x-id-acceso', 'synthetic-access')
      .send({
        id: encrypt('HTTP-ENCRYPTED', 'id'),
        descripcion: encrypt('Synthetic', 'descripcion'),
        activo: encrypt('true', 'activo')
      })
      .expect(201);

    expect(result.body).toMatchObject({
      codigo: '200.Portal-Divisas.200',
      mensaje: 'Operación exitosa.'
    });
    expect(result.body).not.toHaveProperty('detalle');

    const catalog = await request(app.getHttpServer())
      .get(`${config.microservicePath}/api/catalogos/divisas`)
      .set('token', 'synthetic-token')
      .set('x-id-acceso', 'synthetic-access')
      .set('x-correlation-id', 'encrypted-read-correlation')
      .expect(200);
    expect(catalog.body).toMatchObject({
      codigo: '200.Portal-Divisas.200',
      mensaje: 'Operación exitosa.',
      folio: 'encrypted-read-correlation'
    });
    expect(catalog.body.resultado).toEqual(expect.arrayContaining([
      expect.objectContaining({
        id: expect.any(String),
        descripcion: expect.any(String)
      })
    ]));
    expect(catalog.body.resultado[0].id).not.toBe('HTTP-ENCRYPTED');
    await app.close();
  });

  it('protects and registers the new internal audit endpoint with idempotency', async () => {
    const { app, config } = await createTestApplication();
    await app.init();

    const consumerId = 'synthetic-logbook-consumer';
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
        .set('consumerId', consumerId)
        .set('x-correlation-id', 'synthetic-correlation-1')
        .send(payload)
        .expect(201)
    );
    expect(authorizedOutput).not.toContain(consumerId);
    expect(created.body).toMatchObject({
      codigo: '200.Portal-Divisas.200',
      resultado: { id: expect.stringMatching(/^[0-9a-f]{24}$/iu) }
    });
    const createdId = created.body.resultado.id;

    const listed = await request(app.getHttpServer())
      .post(`${config.microservicePath}/api/bitacora`)
      .set('token', 'synthetic-token')
      .set('x-id-acceso', 'synthetic-access')
      .set('consumerId', consumerId)
      .send({ idModulo: 'TEF/DIVISAS' })
      .expect(200);
    expect(listed.body).toMatchObject({
      codigo: '200.Portal-Divisas.200',
      resultado: [
        {
          id: createdId,
          idModulo: 'TEF/DIVISAS',
          idUsuario: 'synthetic-functional-user',
          nombre: 'Synthetic',
          apellidoPaterno: 'Tester',
          detalle: true
        }
      ]
    });
    expect(listed.body.resultado[0]).not.toHaveProperty('datosAnteriores');
    expect(listed.body.resultado[0]).not.toHaveProperty('datosActuales');

    const individual = await request(app.getHttpServer())
      .get(`${config.microservicePath}/api/bitacora/${createdId}`)
      .set('token', 'synthetic-token')
      .set('x-id-acceso', 'synthetic-access')
      .set('consumerId', consumerId)
      .expect(200);
    expect(individual.body).toMatchObject({
      codigo: '200.Portal-Divisas.200',
      resultado: {
        id: createdId,
        datosAnteriores: { active: false },
        datosActuales: { active: true }
      }
    });

    await request(app.getHttpServer())
      .get(`${config.microservicePath}/api/bitacora/65a160800000000000000009`)
      .set('token', 'synthetic-token')
      .set('x-id-acceso', 'synthetic-access')
      .set('consumerId', consumerId)
      .expect(404);

    await request(app.getHttpServer())
      .get(`${config.microservicePath}/api/bitacora/2024-01-01T10:00:00.000`)
      .set('token', 'synthetic-token')
      .set('x-id-acceso', 'synthetic-access')
      .set('consumerId', consumerId)
      .expect(400);

    await request(app.getHttpServer())
      .post(`${config.microservicePath}/api/bitacora`)
      .set('token', 'synthetic-token')
      .set('x-id-acceso', 'synthetic-access')
      .set('consumerId', consumerId)
      .send({ idModulo: 'TEF/$where' })
      .expect(400);

    const duplicate = await request(app.getHttpServer())
      .post(endpoint)
      .set('token', 'synthetic-token')
      .set('x-id-acceso', 'synthetic-access')
      .set('consumerId', consumerId)
      .send(payload)
      .expect(409);
    expect(duplicate.body).toMatchObject({
      codigo: '409.Portal-Divisas.409',
      mensaje: 'El evento ya fue registrado.'
    });

    const differentConsumer = await request(app.getHttpServer())
      .post(endpoint)
      .set('token', 'synthetic-token')
      .set('x-id-acceso', 'synthetic-access')
      .set('consumerId', 'synthetic-logbook-consumer-b')
      .set('x-correlation-id', 'synthetic-correlation-other-consumer')
      .send(payload)
      .expect(201);
    expect(differentConsumer.body.resultado.id).toMatch(/^[0-9a-f]{24}$/iu);

    const afterDuplicate = await request(app.getHttpServer())
      .post(`${config.microservicePath}/api/bitacora`)
      .set('token', 'synthetic-token')
      .set('x-id-acceso', 'synthetic-access')
      .set('consumerId', consumerId)
      .send({ idModulo: 'TEF/DIVISAS' })
      .expect(200);
    expect(afterDuplicate.body.resultado).toHaveLength(2);
    expect(new Set(afterDuplicate.body.resultado.map((item: { id: string }) => item.id)).size).toBe(2);

    const invalid = await request(app.getHttpServer())
      .post(endpoint)
      .set('token', 'synthetic-token')
      .set('x-id-acceso', 'synthetic-access')
      .set('consumerId', consumerId)
      .send({ ...payload, unexpected: true })
      .expect(400);
    expect(invalid.body).toMatchObject({
      codigo: '400.Portal-Divisas.400',
      mensaje: 'Petición no válida.'
    });
    expect(invalid.body.detalles).toEqual(expect.arrayContaining([
      expect.stringContaining('unexpected')
    ]));

    const malicious = await request(app.getHttpServer())
      .post(endpoint)
      .set('token', 'synthetic-token')
      .set('x-id-acceso', 'synthetic-access')
      .set('consumerId', consumerId)
      .send({ ...payload, datosActuales: { $where: 'synthetic' } })
      .expect(400);
    expect(malicious.body).toMatchObject({
      codigo: '400.Portal-Divisas.400',
      mensaje: 'Petición no válida.'
    });

    const invalidIdentifier = await request(app.getHttpServer())
      .post(endpoint)
      .set('token', 'synthetic-token')
      .set('x-id-acceso', 'synthetic-access')
      .set('consumerId', consumerId)
      .send({ ...payload, correlationId: 'consumer-supplied-correlation' })
      .expect(400);
    expect(invalidIdentifier.body).toMatchObject({
      codigo: '400.Portal-Divisas.400',
      mensaje: 'Petición no válida.'
    });

    await request(app.getHttpServer())
      .post(endpoint)
      .set('consumerId', consumerId)
      .send(payload)
      .expect(401);

    await app.close();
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
        .set('consumerId', rejectedConsumerId)
        .set('x-correlation-id', 'synthetic-correlation-unauthorized')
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
