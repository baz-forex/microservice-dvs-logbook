import { loadConfig } from '../src/config/config';
import { response } from '../src/common/response';
import { sanitizeForLogging } from '../src/common/http-logger';

describe('Logbook baseline smoke', () => {
  it('loads safe in-memory configuration with legacy headers and version', () => {
    const config = loadConfig({ NODE_ENV: 'test', MICROSERVICE_PORT: '5050' });
    expect(config.useInMemory).toBe(true);
    expect(config.tokenHeader).toBe('token');
    expect(config.accessHeader).toBe('x-id-acceso');
    expect(config.microservicePath).toBe('/v1');
  });

  it('keeps the response envelope flat', () => {
    expect(response('OK', [{ id: 'synthetic-id' }])).toMatchObject({
      codigo: '200.Portal-Divisas.200',
      resultado: [{ id: 'synthetic-id' }]
    });
  });

  it('redacts sensitive headers from structured logs', () => {
    const value = sanitizeForLogging({
      token: 'synthetic-token',
      password: 'synthetic-password',
      correlationId: 'c-1'
    });
    expect(value).toEqual({
      token: '[REDACTED]',
      password: '[REDACTED]',
      correlationId: 'c-1'
    });
  });
});
