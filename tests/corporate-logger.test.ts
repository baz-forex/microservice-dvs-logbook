import { loadCorporateLogger } from '../src/common/corporate-logger';

describe('corporate logger bootstrap', () => {
  it('rejects initialization failures without activating a fallback logger', () => {
    const loadModule = vi.fn(() => {
      throw new Error('synthetic secret from dependency');
    });
    let thrown: unknown;

    try {
      loadCorporateLogger(loadModule);
    } catch (error) {
      thrown = error;
    }

    expect(thrown).toBeInstanceOf(Error);
    expect((thrown as Error).message).toBe(
      'No se pudo inicializar el logger corporativo. Verifica la configuración de monitoreo y la dependencia @gs/logger.'
    );
    expect((thrown as Error).message).not.toContain('synthetic secret');
    expect(loadModule).toHaveBeenCalledTimes(1);
  });
});
