import { createLoggerHttpConfig, sanitizeForLogging } from '../src/common/http-logger';

describe('HTTP logger sanitization', () => {
  it('redacts sensitive keys recursively without changing the source object', () => {
    const source = {
      headers: { token: 'synthetic-token', 'x-id-acceso': 'synthetic-access' },
      nested: { password: 'synthetic-password', safe: 'visible' },
      amount: 100
    };

    const sanitized = sanitizeForLogging(source);

    expect(sanitized).toEqual({
      headers: { token: '[REDACTED]', 'x-id-acceso': '[REDACTED]' },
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
});
