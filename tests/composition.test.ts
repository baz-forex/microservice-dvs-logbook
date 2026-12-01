import 'reflect-metadata';
import { DocumentDBModule } from '@gs/documentdb';
import { CryptoModule } from '@gs/crypto';
import { KeysService } from '@gs/crypto';
import { HealthModule } from '@gs/health';
import { ProxyModule } from '@gs/proxy';
import { HttpModule } from '@nestjs/axios';
import { getConnectionToken } from '@nestjs/mongoose';
import { CatalogsModule } from '../src/modules/catalogs/catalogs.module';
import { CommonModule } from '../src/modules/common';
import { InMemoryCatalogRepository } from '../src/modules/catalogs/infrastructure/in-memory.repository';
import { DocumentDbCatalogRepository } from '../src/modules/catalogs/infrastructure/documentdb.repository';
import { MongoCatalogRepository } from '../src/modules/catalogs/infrastructure/mongo.repository';
import { CATALOG_REPOSITORY } from '../src/modules/catalogs/tokens';
import { CacheService } from '../src/common/cache.service';
import { AppModule } from '../src/app.module';
import {
  AllExceptionsFilterProvider,
  ResponseInterceptorProvider,
  SerializerInterceptorProvider
} from '../src/common/providers';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { ProxyAuthGuard } from '@gs/proxy';

const environmentKeys = [
  'NODE_ENV',
  'USE_IN_MEMORY',
  'MICROSERVICE_PORT',
  'DATABASE_ENGINE',
  'MONGO_URI',
  'CATALOGS_DB',
  'LOGBOOK_DB',
  'LOGBOOK_COLLECTION',
  'LOGBOOK_ALLOWED_CONSUMERS',
  'DOCUMENT_DB_DATABASE',
  'DOCUMENT_DB_CONNECTION_ATTEMPTS',
  'DOCUMENT_DB_CONNECTION_TIMEOUT',
  'DOCUMENT_DB_CERTIFICATED_NAME',
  'DOCUMENT_DB_CREDENTIALS_SECRET',
  'DOCUMENT_DB_URI'
] as const;

function withEnvironment(values: NodeJS.ProcessEnv, callback: () => void): void {
  const previous = Object.fromEntries(environmentKeys.map(key => [key, process.env[key]]));
  try {
    for (const key of environmentKeys) {
      delete process.env[key];
    }
    Object.assign(process.env, values);
    callback();
  } finally {
    for (const key of environmentKeys) {
      const value = previous[key];
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

function repositoryProvider(dynamicModule: ReturnType<typeof CatalogsModule.register>): any {
  return (dynamicModule.providers || []).find((provider: any) => provider.provide === CATALOG_REPOSITORY);
}

describe('catalog persistence composition', () => {
  it('registers transversal integrations once in the global common module', () => {
    const imports = Reflect.getMetadata('imports', CommonModule) as unknown[];
    const exports = Reflect.getMetadata('exports', CommonModule) as unknown[];

    expect(imports).toEqual(expect.arrayContaining([
      HttpModule,
      HealthModule,
      ProxyModule,
      CryptoModule
    ]));
    expect(imports).toHaveLength(5);
    expect(Reflect.getMetadata('controllers', CommonModule)).toEqual([]);
    expect(Reflect.getMetadata('providers', CommonModule)).toEqual([CacheService]);
    expect(exports).toEqual([HttpModule, HealthModule, ProxyModule, CryptoModule, CacheService]);
  });

  it('registers global providers once in the application module', () => {
    const providers = Reflect.getMetadata('providers', AppModule) as any[];

    expect(providers).toEqual(expect.arrayContaining([
      AllExceptionsFilterProvider,
      ResponseInterceptorProvider,
      SerializerInterceptorProvider
    ]));
    expect(providers.filter(provider => provider?.provide === APP_FILTER)).toHaveLength(1);
    expect(providers.filter(provider => provider?.provide === APP_INTERCEPTOR)).toHaveLength(3);
  });

  it('does not compose monitoring when logging is explicitly disabled', () => {
    const imports = Reflect.getMetadata('imports', AppModule) as unknown[];
    expect(imports.some(item => (item as { name?: string })?.name === 'MonitoringModule')).toBe(false);
  });

  it('registers only the MongoDB repository for MongoDB', () => {
    withEnvironment({
      NODE_ENV: 'production',
      MICROSERVICE_PORT: '5050',
      DATABASE_ENGINE: 'mongodb',
      MONGO_URI: 'mongodb://localhost:27017',
      CATALOGS_DB: 'catalogs',
      LOGBOOK_DB: 'logbook',
      LOGBOOK_COLLECTION: 'bitacoraPortalDivisas',
      LOGBOOK_ALLOWED_CONSUMERS: 'synthetic-logbook-consumer'
    }, () => {
      const dynamicModule = CatalogsModule.register({ database: 'mongodb' });
      const provider = repositoryProvider(dynamicModule);

      expect(provider.useFactory).toBeDefined();
      expect(provider.useFactory({ mongoUri: 'mongodb://localhost:27017', catalogsDb: 'catalogs', collections: {} })).toBeInstanceOf(MongoCatalogRepository);
      expect((dynamicModule.imports || []).some((item: any) => item?.module === DocumentDBModule)).toBe(false);
    });
  });

  it('registers DocumentDB with the default connection and excludes MongoDB', () => {
    withEnvironment({
      NODE_ENV: 'production',
      MICROSERVICE_PORT: '5050',
      DATABASE_ENGINE: 'documentdb',
      DOCUMENT_DB_DATABASE: 'catalogs',
      DOCUMENT_DB_CONNECTION_ATTEMPTS: '3',
      DOCUMENT_DB_CONNECTION_TIMEOUT: '90000',
      DOCUMENT_DB_CERTIFICATED_NAME: 'certificate.pem',
      DOCUMENT_DB_CREDENTIALS_SECRET: 'secret',
      DOCUMENT_DB_URI: 'mongodb://documentdb',
      LOGBOOK_DB: 'logbook',
      LOGBOOK_COLLECTION: 'bitacoraPortalDivisas',
      LOGBOOK_ALLOWED_CONSUMERS: 'synthetic-logbook-consumer'
    }, () => {
      const dynamicModule = CatalogsModule.register({ database: 'documentdb' });
      const provider = repositoryProvider(dynamicModule);
      const connection = { db: { collection: vi.fn() } } as any;
      const repository = provider.useFactory(connection);

      expect((dynamicModule.imports || []).some((item: any) => item?.module === DocumentDBModule)).toBe(true);
      expect(provider.inject).toEqual([getConnectionToken()]);
      expect(repository).toBeInstanceOf(DocumentDbCatalogRepository);
      expect((repository as DocumentDbCatalogRepository)['connection']).toBe(connection);
      expect(repository).not.toBeInstanceOf(MongoCatalogRepository);
    });
  });

  it('keeps the in-memory repository independent of the selected engine', () => {
    withEnvironment({
      NODE_ENV: 'test',
      MICROSERVICE_PORT: '5050',
      DATABASE_ENGINE: 'documentdb'
    }, () => {
      const dynamicModule = CatalogsModule.register({ database: 'documentdb' });
      const provider = repositoryProvider(dynamicModule);

      expect(provider.useClass).toBe(InMemoryCatalogRepository);
      expect((dynamicModule.imports || []).some((item: any) => item?.module === DocumentDBModule)).toBe(false);
       expect(dynamicModule.providers).not.toContain(KeysService);
       expect(dynamicModule.providers).not.toContain(ProxyAuthGuard);
    });
  });
});
