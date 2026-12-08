import type { Request, Response } from 'express';
import { correlationMiddleware } from '../src/common/correlation';

function responseDouble() {
  return {
    setHeader: vi.fn()
  } as unknown as Response;
}

describe('canonical correlation boundary', () => {
  it('uses the canonical correlation header and propagates request id', () => {
    const request = {
      header: (name: string) => name === 'x-id-correlacion' ? 'synthetic-correlation' : undefined,
      get: (name: string) => name === 'x-id-correlacion' ? 'synthetic-correlation' : undefined,
      headers: { 'x-id-correlacion': 'synthetic-correlation' } as Record<string, string>
    } as unknown as Request;
    const response = responseDouble();
    const next = vi.fn();

    correlationMiddleware(request, response, next);

    expect(request.headers['x-id-correlacion']).toBe('synthetic-correlation');
    expect(request.headers['x-id-solicitud']).toBe('synthetic-correlation');
    expect(request.headers['x-id-traza']).toBe('synthetic-correlation');
    expect(response.setHeader).toHaveBeenCalledWith('x-id-correlacion', 'synthetic-correlation');
    expect(response.setHeader).toHaveBeenCalledWith('x-id-solicitud', 'synthetic-correlation');
    expect(response.setHeader).toHaveBeenCalledWith('x-id-traza', 'synthetic-correlation');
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
