import { loadConfig } from '../src/config/config';
import { response } from '../src/common/response';
import { sanitizeForLogging } from '../src/common/http-logger';

describe('Logbook baseline smoke', () => {
  it('loads safe in-memory configuration with canonical headers and version', () => {
    const config = loadConfig({ NODE_ENV: 'test', MICROSERVICE_PORT: '5050' });
    expect(config.useInMemory).toBe(true);
    expect(config.tokenHeader).toBe('token');
    expect(config.accessHeader).toBe('x-id-acceso');
    expect(config.microservicePath).toBe('/v1');
  });

  it('keeps the response envelope flat', () => {
    const value = response('OK', [{ id: 'synthetic-id' }]);
    expect(value).toMatchObject({ resultado: [{ id: 'synthetic-id' }] });
    expect(value).not.toHaveProperty('codigo');
  });

  it('redacts sensitive headers from structured logs', () => {
    const value = sanitizeForLogging({
      token: 'synthetic-token',
      password: 'synthetic-password',
      'x-id-consumidor': 'synthetic-consumer',
      idConsumidor: 'synthetic-consumer',
      'x-id-correlacion': 'c-1',
      idCorrelacion: 'c-1'
    });
    expect(value).toEqual({
      token: '[REDACTED]',
      password: '[REDACTED]',
      'x-id-consumidor': '[REDACTED]',
      idConsumidor: '[REDACTED]',
      'x-id-correlacion': '[REDACTED]',
      idCorrelacion: '[REDACTED]'
    });
  });
});
