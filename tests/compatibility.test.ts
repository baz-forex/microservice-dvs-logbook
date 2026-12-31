import request from 'supertest';
import { generateKeyPairSync } from 'node:crypto';
import { KeysService } from '@gs/crypto';
import { FailedProxyAuthException, ProxyAuthGuard } from '@gs/proxy';
import { UnauthorizedCustomException } from '@gs/errors';
import { createApplication } from '../src/main';
import { AUDIT_IDENTITY_RESOLVER } from '../src/modules/logbook/tokens';
import {
  compareCompatibilityResponse,
  CompatibilityError,
  loadCompatibilityFixture,
  type CompatibilityScenario,
} from './support/compatibility';

const fixture = loadCompatibilityFixture('logbook');

const syntheticKeys = {
  symmetricKey: Buffer.alloc(32, 7).toString('base64'),
  hmacKey: Buffer.alloc(32, 11).toString('base64'),
};

const { publicKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
} as any);
const publicKeyValue = publicKey
  .replace('-----BEGIN PUBLIC KEY-----', '')
  .replace('-----END PUBLIC KEY-----', '')
  .replace(/\n/g, '')
  .trim();

const originalEnvironment = {
  allowedConsumers: process.env.LOGBOOK_ALLOWED_CONSUMERS,
  coordinationEnabled: process.env.LOGBOOK_COORDINATION_ENABLED,
  reservationMs: process.env.LOGBOOK_COORDINATION_RESERVATION_MS,
  microservicePrefix: process.env.MICROSERVICE_PREFIX,
  microserviceVersion: process.env.MICROSERVICE_VERSION,
};

function restoreEnvironment(name: string, value: string | undefined): void {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}

beforeAll(() => {
  process.env.LOGBOOK_ALLOWED_CONSUMERS = 'synthetic-logbook-consumer,synthetic-logbook-consumer-b';
  process.env.LOGBOOK_COORDINATION_ENABLED = 'false';
  process.env.LOGBOOK_COORDINATION_RESERVATION_MS = '120000';
  process.env.MICROSERVICE_PREFIX = '';
  process.env.MICROSERVICE_VERSION = '1';
});

afterAll(() => {
  restoreEnvironment('LOGBOOK_ALLOWED_CONSUMERS', originalEnvironment.allowedConsumers);
  restoreEnvironment('LOGBOOK_COORDINATION_ENABLED', originalEnvironment.coordinationEnabled);
  restoreEnvironment('LOGBOOK_COORDINATION_RESERVATION_MS', originalEnvironment.reservationMs);
  restoreEnvironment('MICROSERVICE_PREFIX', originalEnvironment.microservicePrefix);
  restoreEnvironment('MICROSERVICE_VERSION', originalEnvironment.microserviceVersion);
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
      }),
    },
  },
  {
    provide: KeysService,
    useValue: {
      getKeys: vi.fn(async (request: any) => {
        const access = request.header?.('x-id-acceso') ?? request.headers?.['x-id-acceso'];
        if (access !== 'synthetic-access') {
          throw new UnauthorizedCustomException(
            'El x-id-acceso está expirado o no es válido, favor de solicitar uno nuevo',
          );
        }
        return {
          privateKey: 'synthetic-private-key',
          publicKey: publicKeyValue,
          symmetricKey: syntheticKeys.symmetricKey,
          hmacKey: syntheticKeys.hmacKey,
          accessId: 'synthetic-access',
        };
      }),
    },
  },
] as const;

function createTestApplication() {
  vi.spyOn(ProxyAuthGuard.prototype, 'canActivate').mockImplementation(
    testSecurityOverrides[0].useValue.canActivate,
  );
  vi.spyOn(KeysService.prototype, 'getKeys').mockImplementation(
    testSecurityOverrides[1].useValue.getKeys,
  );
  return createApplication({ securityOverrides: testSecurityOverrides });
}

function scenario(id: string): CompatibilityScenario {
  const value = fixture.scenarios[id];
  if (!value) throw new Error(`Escenario de compatibilidad no encontrado: ${id}`);
  return value;
}

function toResponse(res: { status: number; headers: Record<string, unknown>; body: unknown }) {
  return { status: res.status, headers: res.headers, body: res.body };
}

function requestHeaders(
  correlationId: string,
  overrides: Record<string, string> = {},
): Record<string, string> {
  return {
    token: 'synthetic-token',
    'x-id-acceso': 'synthetic-access',
    'x-id-consumidor': 'synthetic-logbook-consumer',
    'x-id-correlacion': correlationId,
    ...overrides,
  };
}

function applyHeaders<T extends { set(name: string, value: string): T }>(
  req: T,
  headers: Record<string, string>,
): T {
  let next = req;
  for (const [name, value] of Object.entries(headers)) next = next.set(name, value);
  return next;
}

describe('Logbook corporate compatibility', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('matches the success fixture for the internal audit endpoint', async () => {
    const { app } = await createTestApplication();
    await app.init();
    try {
      const expected = structuredClone(scenario('success'));
      const expectedBody = expected.expected.body as {
        resultado?: { id?: string };
      };
      if (expectedBody.resultado) {
        expectedBody.resultado.id = '${ciphertext}';
      }
      const correlationId = 'synthetic-logbook-success-correlation';
      const response = await applyHeaders(
        request(app.getHttpServer()).post(expected.request.path),
        requestHeaders(correlationId),
      ).send(expected.request.body);

      compareCompatibilityResponse('logbook', expected.expected, toResponse(response), {
        context: { correlationId },
      });
    } finally {
      await app.close();
    }
  });

  it('matches the unauthorized fixture when access credentials are rejected', async () => {
    const { app } = await createTestApplication();
    await app.init();
    try {
      const expected = scenario('unauthorized');
      const correlationId = 'synthetic-logbook-unauthorized-correlation';
      const response = await applyHeaders(
        request(app.getHttpServer()).post(expected.request.path),
        requestHeaders(correlationId, { 'x-id-acceso': 'synthetic-rejected-access' }),
      ).send(scenario('success').request.body);

      compareCompatibilityResponse('logbook', expected.expected, toResponse(response), {
        context: { correlationId },
      });
    } finally {
      await app.close();
    }
  });

  it('matches the forbidden fixture when the consumer is not registered', async () => {
    const { app } = await createTestApplication();
    await app.init();
    try {
      const expected = scenario('forbidden');
      const correlationId = 'synthetic-logbook-forbidden-correlation';
      const response = await applyHeaders(
        request(app.getHttpServer()).post(expected.request.path),
        requestHeaders(correlationId, {
          'x-id-consumidor': 'synthetic-unregistered-consumer',
        }),
      ).send(scenario('success').request.body);

      compareCompatibilityResponse('logbook', expected.expected, toResponse(response), {
        context: { correlationId },
      });
    } finally {
      await app.close();
    }
  });

  it('matches the validation fixture for unexpected payload properties', async () => {
    const { app } = await createTestApplication();
    await app.init();
    try {
      const expected = scenario('validation');
      const correlationId = 'synthetic-logbook-validation-correlation';
      const response = await applyHeaders(
        request(app.getHttpServer()).post(expected.request.path),
        requestHeaders(correlationId),
      ).send(expected.request.body);

      compareCompatibilityResponse('logbook', expected.expected, toResponse(response), {
        context: { correlationId },
      });
    } finally {
      await app.close();
    }
  });

  it('matches the not_found fixture for an unknown audit event', async () => {
    const { app } = await createTestApplication();
    await app.init();
    try {
      const expected = scenario('not_found');
      const correlationId = 'synthetic-logbook-not-found-correlation';
      const path = expected.request.path.replace('${objectId}', '65a160800000000000000009');
      const response = await applyHeaders(
        request(app.getHttpServer()).get(path),
        requestHeaders(correlationId),
      );

      compareCompatibilityResponse('logbook', expected.expected, toResponse(response), {
        context: { correlationId },
      });
    } finally {
      await app.close();
    }
  });

  it('matches the conflict fixture for a duplicated idempotency key', async () => {
    const { app } = await createTestApplication();
    await app.init();
    try {
      const expected = scenario('conflict');
      const correlationId = 'synthetic-logbook-conflict-correlation';
      await applyHeaders(
        request(app.getHttpServer()).post(expected.request.path),
        requestHeaders('synthetic-logbook-conflict-precondition'),
      ).send(expected.request.body).expect(201);

      const response = await applyHeaders(
        request(app.getHttpServer()).post(expected.request.path),
        requestHeaders(correlationId),
      ).send(expected.request.body);

      compareCompatibilityResponse('logbook', expected.expected, toResponse(response), {
        context: { correlationId },
      });
    } finally {
      await app.close();
    }
  });

  it('matches the service_unavailable fixture when coordination is disabled', async () => {
    const { app } = await createTestApplication();
    await app.init();
    try {
      const expected = scenario('service_unavailable');
      const correlationId = 'synthetic-logbook-unavailable-correlation';
      const response = await applyHeaders(
        request(app.getHttpServer()).post(expected.request.path),
        requestHeaders(correlationId),
      ).send(expected.request.body);

      compareCompatibilityResponse('logbook', expected.expected, toResponse(response), {
        context: { correlationId },
      });
    } finally {
      await app.close();
    }
  });

  it('matches the expired_reservation fixture after the reservation expires', async () => {
    const previousEnabled = process.env.LOGBOOK_COORDINATION_ENABLED;
    const previousReservation = process.env.LOGBOOK_COORDINATION_RESERVATION_MS;
    process.env.LOGBOOK_COORDINATION_ENABLED = 'true';
    process.env.LOGBOOK_COORDINATION_RESERVATION_MS = '1';
    const { app } = await createTestApplication();
    try {
      await app.init();
      const expected = scenario('expired_reservation');
      const correlationId = 'synthetic-logbook-expired-correlation';

      await applyHeaders(
        request(app.getHttpServer()).post('/v1/interno/eventos-de-auditoria/preparar'),
        requestHeaders('synthetic-logbook-expired-prepare'),
      ).send(scenario('service_unavailable').request.body).expect(201);
      await new Promise(resolve => setTimeout(resolve, 20));

      const response = await applyHeaders(
        request(app.getHttpServer()).post(expected.request.path),
        requestHeaders(correlationId),
      ).send(expected.request.body);

      compareCompatibilityResponse('logbook', expected.expected, toResponse(response), {
        context: { correlationId },
      });
    } finally {
      await app.close();
      restoreEnvironment('LOGBOOK_COORDINATION_ENABLED', previousEnabled);
      restoreEnvironment('LOGBOOK_COORDINATION_RESERVATION_MS', previousReservation);
    }
  });

  it('matches the internal_error fixture without leaking implementation details', async () => {
    const { app } = await createTestApplication();
    await app.init();
    try {
      const expected = scenario('internal_error');
      const correlationId = 'synthetic-logbook-internal-error-correlation';
      const resolver = app.get(AUDIT_IDENTITY_RESOLVER) as {
        resolve: (context: unknown) => Promise<unknown>;
      };
      vi.spyOn(resolver, 'resolve').mockRejectedValueOnce(
        new Error('synthetic identity resolution failure'),
      );
      const response = await applyHeaders(
        request(app.getHttpServer()).post(expected.request.path),
        requestHeaders(correlationId),
      ).send(expected.request.body);

      compareCompatibilityResponse('logbook', expected.expected, toResponse(response), {
        context: { correlationId },
      });
    } finally {
      await app.close();
    }
  });

  it('matches the unsupported version fixture without routing to another version', async () => {
    const { app } = await createTestApplication();
    await app.init();
    try {
      const correlationId = 'synthetic-logbook-version-correlation';
      const unsupportedPath = fixture.uriVersioning.unsupportedPath;
      if (!unsupportedPath) {
        throw new Error('El fixture de Logbook no declara unsupportedPath');
      }
      const response = await applyHeaders(
        request(app.getHttpServer()).get(unsupportedPath),
        requestHeaders(correlationId),
      );

      compareCompatibilityResponse(
        'logbook',
        fixture.uriVersioning.unsupportedExpected,
        toResponse(response),
        { context: { correlationId } },
      );
    } finally {
      await app.close();
    }
  });

  it('reports consumer and field when a synthetic divergence is introduced', async () => {
    const { app } = await createTestApplication();
    await app.init();
    try {
      const expected = structuredClone(scenario('success').expected);
      const correlationId = 'synthetic-logbook-divergence-correlation';
      const response = await applyHeaders(
        request(app.getHttpServer()).post(scenario('success').request.path),
        requestHeaders(correlationId),
      ).send(scenario('success').request.body);
      const actual = toResponse(response);
      const body = expected.body as Record<string, unknown>;
      body.mensaje = 'Divergencia sintética.';

      let captured: unknown;
      try {
        compareCompatibilityResponse('logbook', expected, actual, { context: { correlationId } });
      } catch (error) {
        captured = error;
      }

      expect(captured).toBeInstanceOf(CompatibilityError);
      expect(captured).toMatchObject({
        subject: 'logbook',
        field: 'body.mensaje',
      });
      expect((captured as Error).message).toContain('Compatibilidad [logbook] body.mensaje');
    } finally {
      await app.close();
    }
  });
});
