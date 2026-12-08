import { loadConfig } from '../src/config/config';

describe('configuration validation', () => {
  it('allows Logbook persistence settings to be selected by the application module', () => {
    const config = loadConfig({
      NODE_ENV: 'production',
      USE_IN_MEMORY: 'false',
      MICROSERVICE_PORT: '5050',
      MONGO_URI: 'mongodb://localhost:27017',
      LOGBOOK_DB: 'logbook',
      LOGBOOK_COLLECTION: 'bitacoraPortalDivisas',
      LOGBOOK_ALLOWED_CONSUMERS: 'synthetic-logbook-consumer'
    });
    expect(config.port).toBe(5050);
    expect(config.databaseEngine).toBe('mongodb');
    expect(config.logbookDb).toBe('logbook');
    expect(config.logbookCollection).toBe('bitacoraPortalDivisas');
  });

  it('defaults to MongoDB when no engine is configured', () => {
    expect(loadConfig({
      NODE_ENV: 'production',
      MICROSERVICE_PORT: '5050',
      MONGO_URI: 'mongodb://localhost:27017',
      LOGBOOK_DB: 'logbook',
      LOGBOOK_COLLECTION: 'bitacoraPortalDivisas',
      LOGBOOK_ALLOWED_CONSUMERS: 'synthetic-logbook-consumer'
    }).databaseEngine).toBe('mongodb');
  });

  it('accepts the DocumentDB engine and its corporate settings', () => {
    expect(loadConfig({
      NODE_ENV: 'production',
      MICROSERVICE_PORT: '5050',
      DATABASE_ENGINE: 'documentdb',
      DOCUMENT_DB_DATABASE: 'logbook',
      DOCUMENT_DB_CONNECTION_ATTEMPTS: '3',
      DOCUMENT_DB_CONNECTION_TIMEOUT: '90000',
      DOCUMENT_DB_CERTIFICATED_NAME: 'rds-combined-ca-bundle.pem',
      DOCUMENT_DB_CREDENTIALS_SECRET: 'secret',
      DOCUMENT_DB_URI: 'mongodb://documentdb',
      LOGBOOK_DB: 'logbook',
      LOGBOOK_COLLECTION: 'bitacoraPortalDivisas',
      LOGBOOK_ALLOWED_CONSUMERS: 'synthetic-logbook-consumer'
    }).databaseEngine).toBe('documentdb');
  });

  it('rejects an unsupported engine explicitly', () => {
    expect(() => loadConfig({
      NODE_ENV: 'production',
      MICROSERVICE_PORT: '5050',
      DATABASE_ENGINE: 'postgres',
      MONGO_URI: 'mongodb://localhost:27017',
      LOGBOOK_DB: 'logbook',
      LOGBOOK_COLLECTION: 'bitacoraPortalDivisas',
      LOGBOOK_ALLOWED_CONSUMERS: 'synthetic-logbook-consumer'
    })).toThrow('DATABASE_ENGINE must be one of: mongodb, documentdb');
  });

  it('requires only the active engine configuration', () => {
    expect(() => loadConfig({
      NODE_ENV: 'production',
      MICROSERVICE_PORT: '5050',
      MONGO_URI: 'mongodb://localhost:27017'
    })).toThrow('LOGBOOK_DB');

    expect(() => loadConfig({
      NODE_ENV: 'production',
      MICROSERVICE_PORT: '5050',
      DATABASE_ENGINE: 'documentdb',
      DOCUMENT_DB_DATABASE: 'logbook',
      DOCUMENT_DB_CONNECTION_ATTEMPTS: '3',
      DOCUMENT_DB_CONNECTION_TIMEOUT: '90000',
      DOCUMENT_DB_CERTIFICATED_NAME: 'certificate.pem',
      DOCUMENT_DB_CREDENTIALS_SECRET: 'secret'
    })).toThrow('DOCUMENT_DB_URI');
  });

  it('requires an explicit Logbook database and collection outside memory mode', () => {
    expect(() => loadConfig({
      NODE_ENV: 'production',
      MICROSERVICE_PORT: '5050',
      MONGO_URI: 'mongodb://localhost:27017'
    })).toThrow('LOGBOOK_DB');

    expect(() => loadConfig({
      NODE_ENV: 'production',
      MICROSERVICE_PORT: '5050',
      MONGO_URI: 'mongodb://localhost:27017',
      LOGBOOK_DB: 'logbook'
    })).toThrow('LOGBOOK_COLLECTION');
  });

  it('skips external database requirements for in-memory and test environments', () => {
    expect(loadConfig({
      NODE_ENV: 'test',
      MICROSERVICE_PORT: '5050',
      DATABASE_ENGINE: 'documentdb'
    }).useInMemory).toBe(true);
    expect(loadConfig({
      NODE_ENV: 'development',
      USE_IN_MEMORY: 'true',
      MICROSERVICE_PORT: '5050',
      DATABASE_ENGINE: 'mongodb'
    }).useInMemory).toBe(true);
  });

  it('uses the legacy proxy header names by default', () => {
    const config = loadConfig({
      NODE_ENV: 'test',
      MICROSERVICE_PORT: '5050'
    });
    expect({ token: config.tokenHeader, access: config.accessHeader })
      .toEqual({ token: 'token', access: 'x-id-acceso' });
    expect(config.microservicePath).toBe('/v1');
    expect(config.auditAllowedConsumers).toEqual(['synthetic-logbook-consumer']);
  });

  it('keeps coordination disabled until every production gate is explicit', () => {
    expect(loadConfig({
      NODE_ENV: 'production',
      MICROSERVICE_PORT: '5050',
      MONGO_URI: 'mongodb://localhost:27017',
      LOGBOOK_DB: 'MonitoreoClientes',
      LOGBOOK_COLLECTION: 'bitacoraPortalDivisas',
      LOGBOOK_COORDINATION_COLLECTION: 'operacionesAuditoria',
      LOGBOOK_ALLOWED_CONSUMERS: 'synthetic-logbook-consumer',
      LOGBOOK_COORDINATION_ENABLED: 'true'
    }).coordinationEnabled).toBe(false);
    expect(loadConfig({
      NODE_ENV: 'production',
      MICROSERVICE_PORT: '5050',
      MONGO_URI: 'mongodb://localhost:27017',
      LOGBOOK_DB: 'MonitoreoClientes',
      LOGBOOK_COLLECTION: 'bitacoraPortalDivisas',
      LOGBOOK_COORDINATION_COLLECTION: 'operacionesAuditoria',
      LOGBOOK_ALLOWED_CONSUMERS: 'synthetic-logbook-consumer',
      LOGBOOK_COORDINATION_ENABLED: 'true',
      LOGBOOK_COORDINATION_GATES: 'security,data,persistence,idempotency,rollback,cutover'
    }).coordinationEnabled).toBe(true);
  });

  it('configures the response serializer with the transversal defaults', () => {
    expect(loadConfig({
      NODE_ENV: 'test',
      MICROSERVICE_PORT: '5050'
    }).serializer).toEqual({
      excludePrefixes: ['_'],
      enableCircularCheck: true,
      excludeExtraneousValues: true,
      exposeDefaultValues: true
    });
  });

  it('normalizes the prefix, URI version and configurable corporate headers', () => {
    const config = loadConfig({
      NODE_ENV: 'test',
      MICROSERVICE_PORT: '5050',
      MICROSERVICE_PREFIX: '/portal-divisas/configuraciones/bitacora/',
      MICROSERVICE_VERSION: 'v2',
      PROXY_HEADER_NAME: 'x-proxy-token',
      SECURITY_HEADER_NAME: 'x-security-access'
    });
    expect(config.microservicePrefix).toBe('/portal-divisas/configuraciones/bitacora');
    expect(config.microserviceVersion).toBe('2');
    expect(config.microservicePath).toBe('/portal-divisas/configuraciones/bitacora/v2');
    expect(config.tokenHeader).toBe('x-proxy-token');
    expect(config.accessHeader).toBe('x-security-access');
  });

  it('requires the microservice port', () => {
    expect(() => loadConfig({ NODE_ENV: 'test' })).toThrow('MICROSERVICE_PORT');
  });
});
