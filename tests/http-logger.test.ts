import { createLoggerHttpConfig, sanitizeForLogging } from '../src/common/http-logger';
import { sanitizeOperationalMetadata } from '../src/common/log-sanitizer';
import { RedactingLogger } from '../src/common/redacting-logger';

describe('HTTP logger sanitization', () => {
  it('redacts sensitive keys recursively without changing the source object', () => {
    const source = {
      headers: { token: 'synthetic-token' },
      nested: { password: 'synthetic-password', safe: 'visible' },
      amount: 100
    };

    const sanitized = sanitizeForLogging(source);

    expect(sanitized).toEqual({
      headers: '[REDACTED]',
      nested: { password: '[REDACTED]', safe: 'visible' },
      amount: '[REDACTED]'
    });
    expect(source.nested.password).toBe('synthetic-password');
  });

  it('replaces the corporate dynamic response metadata with sanitized values', () => {
    const config = createLoggerHttpConfig({
      dynamicMeta: () => ({ unsafe: true })
    }) as unknown as {
      requestFilter: (request: unknown, property: string) => unknown;
      responseFilter: (response: unknown, property: string) => unknown;
      dynamicMeta: (request: unknown, response: any) => unknown;
      requestWhitelist: string[];
      responseWhitelist: string[];
    };
    const response = {
      body: { secret: 'synthetic-secret', status: 'ok' },
      getHeaders: () => ({ authorization: 'synthetic-header', 'content-type': 'application/json' })
    };

    expect(config.requestFilter({ body: { password: 'secret' } }, 'body')).toBe('[REDACTED]');
    expect(config.responseFilter(response, 'body')).toBe('[REDACTED]');
    expect(config.dynamicMeta({ header: () => 'synthetic-correlation' }, response)).toEqual({
      meta: { idCorrelacion: 'synthetic-correlation' }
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
    }) as unknown as {
      requestFilter: (request: unknown, property: string) => unknown;
      responseFilter: (response: unknown, property: string) => unknown;
      headerBlacklist: string[];
      requestWhitelist: string[];
      responseWhitelist: string[];
    };

    expect(config.requestFilter({ body: { token: 'synthetic-token' } }, 'body'))
      .toBe('[REDACTED]');
    expect(config.responseFilter({ body: { description: 'synthetic' } }, 'body'))
      .toBe('[REDACTED]');
    expect(config.headerBlacklist).toEqual(expect.arrayContaining([
      'authorization',
      'token',
      'x-id-acceso',
      'x-id-consumidor',
      'x-id-correlacion',
      'consumerid'
    ]));
    expect(config.requestWhitelist).toEqual(['method', 'originalUrl']);
    expect(config.responseWhitelist).toEqual(['statusCode']);
  });

  it('normalizes URLs by removing query strings and bounding their length', () => {
    const config = createLoggerHttpConfig({}) as unknown as {
      requestFilter: (request: unknown, property: string) => unknown;
    };
    const normalized = config.requestFilter({
      originalUrl: `/interno/eventos-de-auditoria?token=synthetic-token&email=synthetic@example.invalid${'x'.repeat(600)}`
    }, 'originalUrl');

    expect(normalized).toBe('/interno/eventos-de-auditoria');
    expect(String(normalized)).not.toContain('synthetic-token');
    expect(String(normalized)).not.toContain('synthetic@example.invalid');
    expect(String(normalized).length).toBeLessThanOrEqual(512);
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

  it('keeps only bounded operational metadata', () => {
    expect(sanitizeOperationalMetadata({
      operation: 'POST /api/bitacora',
      status: 200,
      idCorrelacion: 'synthetic-correlation',
      token: 'synthetic-token',
      headers: { authorization: 'synthetic-secret' },
      body: { email: 'synthetic@example.invalid' },
      query: { password: 'synthetic-password' }
    })).toEqual({
      operation: 'POST /api/bitacora',
      status: 200,
      idCorrelacion: 'synthetic-correlation'
    });
  });
});
