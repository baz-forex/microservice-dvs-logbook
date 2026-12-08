import { createLoggerHttpConfig, sanitizeForLogging } from '../src/common/http-logger';
import { RedactingLogger } from '../src/common/redacting-logger';

describe('HTTP logger sanitization', () => {
  it('redacts sensitive keys recursively without changing the source object', () => {
    const source = {
      headers: {
        token: 'synthetic-token',
        'x-id-acceso': 'synthetic-access',
        'x-id-consumidor': 'synthetic-logbook-consumer',
        idConsumidor: 'synthetic-logbook-consumer',
        'x-id-correlacion': 'synthetic-correlation',
        idCorrelacion: 'synthetic-correlation'
      },
      nested: { password: 'synthetic-password', safe: 'visible' },
      amount: 100
    };

    const sanitized = sanitizeForLogging(source);

    expect(sanitized).toEqual({
      headers: {
        token: '[REDACTED]',
        'x-id-acceso': '[REDACTED]',
        'x-id-consumidor': '[REDACTED]',
        idConsumidor: '[REDACTED]',
        'x-id-correlacion': '[REDACTED]',
        idCorrelacion: '[REDACTED]'
      },
      nested: { password: '[REDACTED]', safe: 'visible' },
      amount: '[REDACTED]'
    });
    expect(source.nested.password).toBe('synthetic-password');
  });

  it('replaces the corporate dynamic response metadata with sanitized values', () => {
    const config = createLoggerHttpConfig({
      dynamicMeta: () => ({ unsafe: true })
    }) as {
      requestFilter: (request: unknown, property: string) => unknown;
      responseFilter: (response: unknown, property: string) => unknown;
      dynamicMeta: (request: unknown, response: any) => unknown;
    };
    const response = {
      body: { secret: 'synthetic-secret', status: 'ok' },
      getHeaders: () => ({ authorization: 'synthetic-header', 'content-type': 'application/json' })
    };

    expect(config.requestFilter({ body: { password: 'secret' } }, 'body')).toEqual({
      password: '[REDACTED]'
    });
    expect(config.responseFilter(response, 'body')).toEqual({
      secret: '[REDACTED]',
      status: 'ok'
    });
    expect(config.dynamicMeta({}, response)).toEqual({
      res: {
        headers: {
          authorization: '[REDACTED]',
          'content-type': 'application/json'
        },
        body: { secret: '[REDACTED]', status: 'ok' }
      }
    });
  });

  it('redacts audit payload fields before structured logging', () => {
    expect(sanitizeForLogging({
      id: '65a160800000000000000005',
      description: 'synthetic description',
       idCorrelacion: 'synthetic-correlation',
      previousState: { sensitive: true },
      currentState: { sensitive: false }
    })).toEqual({
      id: '[REDACTED]',
      description: '[REDACTED]',
       idCorrelacion: '[REDACTED]',
      previousState: '[REDACTED]',
      currentState: '[REDACTED]'
    });
  });

  it('redacts the functional internal audit payload and technical idempotency metadata', () => {
    expect(sanitizeForLogging({
      claveIdempotencia: 'synthetic-key',
      idUsuario: 'synthetic-user',
      nombre: 'Synthetic',
      apellidoPaterno: 'Tester',
      datosAnteriores: { active: false },
      datosActuales: { active: true }
    })).toEqual({
      claveIdempotencia: '[REDACTED]',
      idUsuario: '[REDACTED]',
      nombre: '[REDACTED]',
      apellidoPaterno: '[REDACTED]',
      datosAnteriores: '[REDACTED]',
      datosActuales: '[REDACTED]'
    });
  });

  it('composes the corporate logger configuration with local request and response filters', () => {
    const config = createLoggerHttpConfig({
      requestFilter: () => ({ unsafe: true }),
      responseFilter: () => ({ unsafe: true }),
      headerBlacklist: ['x-corporate-header']
    }) as {
      requestFilter: (request: unknown, property: string) => unknown;
      responseFilter: (response: unknown, property: string) => unknown;
      headerBlacklist: string[];
    };

    expect(config.requestFilter({ body: { token: 'synthetic-token' } }, 'body'))
      .toEqual({ token: '[REDACTED]' });
    expect(config.responseFilter({ body: { description: 'synthetic' } }, 'body'))
      .toEqual({ description: '[REDACTED]' });
    expect(config.headerBlacklist).toEqual(expect.arrayContaining([
      'authorization',
      'token',
      'x-id-acceso',
      'x-id-consumidor',
      'x-id-correlacion',
      'consumerid'
    ]));
  });

  it('redacts sensitive messages emitted by the corporate key dependency', () => {
    const delegate = {
      log: vi.fn(),
      error: vi.fn(),
      warn: vi.fn()
    };
    const logger = new RedactingLogger(delegate);

    logger.log('[SERVICE] Obteniendo llaves desde: https://synthetic-security.invalid/key/synthetic-access | Headers: {"token":"synthetic-token"}');
    logger.log('[SERVICE] Llaves de seguridad obtenidas con cifrado: {"accesoPrivado":"synthetic-private-key"}');

    expect(delegate.log).toHaveBeenNthCalledWith(1, '[REDACTED_SECURITY_EVENT]');
    expect(delegate.log).toHaveBeenNthCalledWith(2, '[REDACTED_SECURITY_EVENT]');
    expect(JSON.stringify(delegate.log.mock.calls)).not.toContain('synthetic-token');
    expect(JSON.stringify(delegate.log.mock.calls)).not.toContain('synthetic-private-key');
  });
});
