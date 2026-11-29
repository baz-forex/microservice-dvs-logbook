import { EnvironmentValidationError, validateEnv } from '../src/validate-env';
import { COLLECTION_KEYS } from '../src/config/collection-keys';

const collectionEnvironment = Object.fromEntries(
  COLLECTION_KEYS.map(key => [key, `configured-${key}`]),
);
const testEnvironment: Record<string, string> = {
  NODE_ENV: 'test',
  MICROSERVICE_PORT: '5050',
  DATABASE_ENGINE: 'documentdb',
  AWS_LOG_ENABLED: 'false',
  UNKNOWN_SETTING: 'preserved',
  ...collectionEnvironment
};

const productionEnvironment: Record<string, string> = {
  NODE_ENV: 'production',
  MICROSERVICE_PORT: '5050',
  DATABASE_ENGINE: 'mongodb',
  MONGO_URI: 'mongodb://localhost:27017',
  CATALOGS_DB: 'catalogs',
  LOGBOOK_DB: 'logbook',
  LOGBOOK_COLLECTION: 'bitacoraPortalDivisas',
  LOGBOOK_ALLOWED_CONSUMERS: 'synthetic-logbook-consumer',
  AWS_LOG_ENABLED: 'false',
  PROXY_SECRET_KEY: 'proxy-secret',
  SECURITY_ENCRYPTION_SYMMETRIC_KEY: 'symmetric-key',
  SECURITY_ENCRYPTION_HMACKEY: 'hmac-key',
  SECURITY_ENCRYPTION_TTL: '300',
  SECURITY_SERVICE_URL: 'https://security.example.test',
  SECURITY_PREFIX: '/security',
  SECURITY_SERVICE_VERSION: 'v1',
  SECURITY_SERVICE_KEYS_PATH: '/keys',
  ...collectionEnvironment
};

describe('validateEnv', () => {
  it('normalizes numbers, booleans, defaults, aliases, and preserves unknown variables', () => {
    const result = validateEnv({
      ...testEnvironment,
      MICROSERVICE_PORT: '5055',
      USE_IN_MEMORY: 'true',
      PROXY_TOKEN_HEADER: 'x-legacy-token'
    });

    expect(result.MICROSERVICE_PORT).toBe(5055);
    expect(result.USE_IN_MEMORY).toBe(true);
    expect(result.MICROSERVICE_URL).toBe('http://localhost:5055');
    expect(result.PROXY_HEADER_NAME).toBe('x-legacy-token');
    expect(result.CATALOG_CURRENCIES_COLLECTION).toBe(
      'configured-CATALOG_CURRENCIES_COLLECTION',
    );
    expect(result.UNKNOWN_SETTING).toBe('preserved');
  });

  it('accepts a complete MongoDB production environment', () => {
    const result = validateEnv(productionEnvironment);

    expect(result.DATABASE_ENGINE).toBe('mongodb');
    expect(result.MICROSERVICE_PORT).toBe(5050);
  });

  it('requires explicit Logbook persistence settings in production', () => {
    const missingDatabase = { ...productionEnvironment };
    delete missingDatabase.LOGBOOK_DB;
    expect(() => validateEnv(missingDatabase)).toThrowError(/LOGBOOK_DB/);

    const missingCollection = { ...productionEnvironment };
    delete missingCollection.LOGBOOK_COLLECTION;
    expect(() => validateEnv(missingCollection)).toThrowError(/LOGBOOK_COLLECTION/);
  });

  it('requires only the active persistence engine', () => {
    expect(() => validateEnv({
      ...productionEnvironment,
      DATABASE_ENGINE: 'mongodb',
      MONGO_URI: undefined
    })).toThrowError(/MONGO_URI/);

    expect(() => validateEnv({
      ...productionEnvironment,
      DATABASE_ENGINE: 'documentdb',
      MONGO_URI: undefined,
      CATALOGS_DB: undefined,
      DOCUMENT_DB_DATABASE: 'catalogs',
      DOCUMENT_DB_CONNECTION_ATTEMPTS: '3',
      DOCUMENT_DB_CONNECTION_TIMEOUT: '90000',
      DOCUMENT_DB_CERTIFICATED_NAME: 'certificate.pem',
      DOCUMENT_DB_CREDENTIALS_SECRET: 'credential-name',
      DOCUMENT_DB_URI: 'mongodb://documentdb'
    })).not.toThrow();
  });

  it('does not require external persistence or corporate secrets in memory/test mode', () => {
    expect(() => validateEnv(testEnvironment)).not.toThrow();
    expect(() => validateEnv({
      NODE_ENV: 'development',
      USE_IN_MEMORY: 'true',
      MICROSERVICE_PORT: '5050',
      DATABASE_ENGINE: 'mongodb',
      AWS_LOG_ENABLED: 'false',
      ...collectionEnvironment
    })).not.toThrow();
  });

  it('validates server choices and formats', () => {
    expect(() => validateEnv({ ...testEnvironment, MICROSERVICE_PORT: '0' }))
      .toThrowError(/MICROSERVICE_PORT/);
    expect(() => validateEnv({ ...testEnvironment, NODE_ENV: 'qa' }))
      .toThrowError(/NODE_ENV/);
    expect(() => validateEnv({ ...testEnvironment, MICROSERVICE_URL: 'not-a-url' }))
      .toThrowError(/MICROSERVICE_URL/);
    expect(() => validateEnv({ NODE_ENV: 'test' })).toThrowError(/MICROSERVICE_PORT/);
    expect(() => validateEnv({ ...testEnvironment, DATABASE_ENGINE: 'postgres' }))
      .toThrowError(/DATABASE_ENGINE/);
  });

  it('treats blank assignments as missing values', () => {
    expect(validateEnv({
      ...testEnvironment,
      MICROSERVICE_URL: '',
      PROXY_TOKEN_HEADER: ''
    }).MICROSERVICE_URL).toBe('http://localhost:5050');

    expect(() => validateEnv({
      ...productionEnvironment,
      PROXY_SECRET_KEY: ''
    })).toThrowError(/PROXY_SECRET_KEY/);
  });

  it('requires every collection name', () => {
    const missingCollection = { ...testEnvironment };
    delete missingCollection.CATALOG_CURRENCIES_COLLECTION;

    expect(() => validateEnv(missingCollection)).toThrowError(
      /CATALOG_CURRENCIES_COLLECTION/,
    );
  });

  it('requires the monitoring block only when monitoring is enabled', () => {
    expect(() => validateEnv(testEnvironment)).not.toThrow();
    expect(() => validateEnv({
      ...testEnvironment,
      AWS_LOG_ENABLED: 'true'
    })).toThrowError(/AWS_LOG_BUCKET/);
  });

  it('disables monitoring only for the exact false string', () => {
    expect(validateEnv(testEnvironment).AWS_LOG_ENABLED).toBe('false');
    expect(() => validateEnv({
      ...testEnvironment,
      AWS_LOG_ENABLED: 'False'
    })).toThrowError(/AWS_LOG_BUCKET/);
    expect(() => validateEnv({
      ...testEnvironment,
      AWS_LOG_ENABLED: undefined
    })).toThrowError(/AWS_LOG_BUCKET/);
  });

  it('uses the corporate upload interval default and validates numeric values', () => {
    const enabled = {
      ...testEnvironment,
      AWS_LOG_ENABLED: 'true',
      AWS_LOG_REGION: 'us-east-1',
      AWS_LOG_BUCKET: 'synthetic-bucket',
      AWS_LOG_PREFIX: 'synthetic-prefix',
      AWS_LOG_MAX_SIZE: '5',
      TEMP_FILES_PATH: 'node_modules/.tmp-corporate-logs'
    };
    expect(validateEnv(enabled).AWS_LOG_UPLOAD_INTERVAL).toBe(10000);
    expect(() => validateEnv({
      ...enabled,
      AWS_LOG_UPLOAD_INTERVAL: 'invalid'
    })).toThrowError(/AWS_LOG_UPLOAD_INTERVAL/);
    expect(() => validateEnv({
      ...enabled,
      TEMP_FILES_PATH: '/dev/null'
    })).toThrowError(/TEMP_FILES_PATH/);
  });

  it('reports variable names without exposing sensitive values', () => {
    const secret = 'do-not-print-this-secret';
    try {
      validateEnv({
        ...testEnvironment,
        MICROSERVICE_PORT: 'invalid',
        PROXY_SECRET_KEY: secret
      });
      throw new Error('expected validation to fail');
    } catch (error) {
      expect(error).toBeInstanceOf(EnvironmentValidationError);
      expect((error as Error).message).toContain('MICROSERVICE_PORT');
      expect((error as Error).message).not.toContain(secret);
      expect((error as Error).message).not.toContain('UNKNOWN_SETTING');
    }
  });

  it('is idempotent when validating the live process environment', () => {
    const previous = { ...process.env };
    try {
      for (const key of Object.keys(process.env)) delete process.env[key];
      Object.assign(process.env, testEnvironment);

      const first = validateEnv(process.env);
      const second = validateEnv(process.env);

      expect(second.MICROSERVICE_PORT).toBe(first.MICROSERVICE_PORT);
      expect(process.env.MICROSERVICE_PORT).toBe('5050');
      expect(process.env.USE_IN_MEMORY).toBe('false');
    } finally {
      for (const key of Object.keys(process.env)) delete process.env[key];
      Object.assign(process.env, previous);
    }
  });
});
