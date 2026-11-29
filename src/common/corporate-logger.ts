type CorporateLoggerModule = typeof import('@gs/logger');

export function loadCorporateLogger(): CorporateLoggerModule {
  if (process.env.AWS_LOG_ENABLED !== 'false') {
    return require('@gs/logger') as CorporateLoggerModule;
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
    return require('@gs/logger') as CorporateLoggerModule;
  } finally {
    globalThis.setInterval = originalSetInterval;
    timers.forEach(timer => clearInterval(timer));
  }
}
