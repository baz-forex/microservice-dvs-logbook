import type { Request, Response } from 'express';
import { correlationMiddleware } from '../src/common/correlation';

function responseDouble() {
  return {
    setHeader: vi.fn()
  } as unknown as Response;
}

describe('canonical correlation boundary', () => {
  it('uses only the canonical correlation header', () => {
    const request = {
      header: (name: string) => name === 'x-id-correlacion' ? 'synthetic-correlation' : undefined,
      get: (name: string) => name === 'x-id-correlacion' ? 'synthetic-correlation' : undefined,
      headers: {
        'x-id-correlacion': 'synthetic-correlation',
        'x-id-solicitud': 'legacy-request',
        'x-id-traza': 'legacy-trace'
      } as Record<string, string>
    } as unknown as Request;
    const response = responseDouble();
    const next = vi.fn();

    correlationMiddleware(request, response, next);

    expect(request.headers['x-id-correlacion']).toBe('synthetic-correlation');
    expect(request.headers['x-id-solicitud']).toBeUndefined();
    expect(request.headers['x-id-traza']).toBeUndefined();
    expect(response.setHeader).toHaveBeenCalledWith('x-id-correlacion', 'synthetic-correlation');
    expect(response.setHeader).not.toHaveBeenCalledWith('x-id-solicitud', expect.anything());
    expect(response.setHeader).not.toHaveBeenCalledWith('x-id-traza', expect.anything());
    expect(response.setHeader).not.toHaveBeenCalledWith('x-correlation-id', expect.anything());
    expect(next).toHaveBeenCalled();
  });

  it('ignores the legacy correlation header and generates a canonical value', () => {
    const request = {
      header: (name: string) => name === 'x-correlation-id' ? 'synthetic-legacy-correlation' : undefined,
      get: () => undefined,
      headers: {} as Record<string, string>
    } as unknown as Request;
    const response = responseDouble();
    const next = vi.fn();

    correlationMiddleware(request, response, next);

    const canonical = request.headers['x-id-correlacion'];
    expect(canonical).toEqual(expect.any(String));
    expect(canonical).not.toBe('synthetic-legacy-correlation');
    expect(response.setHeader).toHaveBeenCalledWith('x-id-correlacion', canonical);
    expect(response.setHeader).not.toHaveBeenCalledWith('x-correlation-id', expect.anything());
  });
});
