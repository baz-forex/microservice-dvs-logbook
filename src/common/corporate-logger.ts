type CorporateLoggerModule = typeof import('@gs/logger');
type CorporateLoggerLoader = () => CorporateLoggerModule;

export function loadCorporateLogger(
  loadModule: CorporateLoggerLoader = () => require('@gs/logger') as CorporateLoggerModule
): CorporateLoggerModule {
  try {
    if (process.env.AWS_LOG_ENABLED !== 'false') {
      return loadModule();
    }

    // Loading @gs/logger creates a flush interval; clear it when monitoring is disabled.
    const timers: ReturnType<typeof setInterval>[] = [];
    const originalSetInterval = globalThis.setInterval;
    globalThis.setInterval = ((...args: Parameters<typeof setInterval>) => {
      const timer = originalSetInterval(...args);
      timers.push(timer);
      return timer;
    }) as typeof setInterval;
    try {
      return loadModule();
    } finally {
      globalThis.setInterval = originalSetInterval;
      timers.forEach(timer => clearInterval(timer));
    }
  } catch (error) {
    throw new Error(
      'No se pudo inicializar el logger corporativo. Verifica la configuración de monitoreo y la dependencia @gs/logger.',
      { cause: error }
    );
  }
}
