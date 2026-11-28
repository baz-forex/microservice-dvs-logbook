import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

describe('corporate monitoring persistence', () => {
  it('writes a controlled corporate log to the synthetic temporary directory', async () => {
    const temporaryPath = mkdtempSync(join(tmpdir(), 'catalog-logger-'));
    const previousEnvironment = {
      AWS_LOG_ENABLED: process.env.AWS_LOG_ENABLED,
      AWS_LOG_REGION: process.env.AWS_LOG_REGION,
      AWS_LOG_BUCKET: process.env.AWS_LOG_BUCKET,
      AWS_LOG_PREFIX: process.env.AWS_LOG_PREFIX,
      AWS_LOG_MAX_SIZE: process.env.AWS_LOG_MAX_SIZE,
      AWS_LOG_UPLOAD_INTERVAL: process.env.AWS_LOG_UPLOAD_INTERVAL,
      TEMP_FILES_PATH: process.env.TEMP_FILES_PATH
    };
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);

    try {
      process.env.AWS_LOG_ENABLED = 'true';
      process.env.AWS_LOG_REGION = 'us-east-1';
      process.env.AWS_LOG_BUCKET = 'synthetic-bucket';
      process.env.AWS_LOG_PREFIX = 'synthetic-prefix';
      process.env.AWS_LOG_MAX_SIZE = '5';
      process.env.AWS_LOG_UPLOAD_INTERVAL = '10000';
      process.env.TEMP_FILES_PATH = temporaryPath;
      vi.resetModules();

      const logger = await import('@gs/logger');
      logger.loggerConfig.log('synthetic-corporate-log');
      await new Promise(resolve => setTimeout(resolve, 1100));

      const logFile = join(temporaryPath, 'logs', 'buffer.txt');
      expect(existsSync(logFile)).toBe(true);
      expect(readFileSync(logFile, 'utf8')).toContain('synthetic-corporate-log');
      expect(write.mock.calls.join(' ')).not.toContain('synthetic-bucket');
    } finally {
      write.mockRestore();
      for (const [key, value] of Object.entries(previousEnvironment)) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
      rmSync(temporaryPath, { recursive: true, force: true });
    }
  });
});
