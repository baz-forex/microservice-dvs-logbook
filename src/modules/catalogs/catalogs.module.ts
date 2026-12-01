import { DynamicModule, Inject, Module } from '@nestjs/common';
import { DocumentDBModule } from '@gs/documentdb';
import { getConnectionToken } from '@nestjs/mongoose';
import type { Connection } from 'mongoose';
import { AppConfig, loadConfig } from '../../config/config';
import { ListCatalogUseCase } from './application/use-cases/list-catalog.use-case';
import { RegisterCurrencyUseCase } from './application/use-cases/register-currency.use-case';
import { UpdateCurrencyUseCase } from './application/use-cases/update-currency.use-case';
import { InMemoryCatalogRepository, InMemoryOperationJournal, NoopAuditAdapter, NoopRegionsAdapter, NoopSegmentsAdapter } from './infrastructure/in-memory.repository';
import { DocumentDbCatalogRepository } from './infrastructure/documentdb.repository';
import { MongoCatalogRepository } from './infrastructure/mongo.repository';
import { CatalogsController } from './presentation/catalogs.controller';
import { APP_CONFIG, AUDIT_PORT, CATALOG_REPOSITORY, OPERATION_JOURNAL, REGIONS_PORT, SEGMENTS_PORT } from './tokens';

export type CatalogDatabase = 'mongodb' | 'documentdb';

export interface CatalogsModuleOptions {
  database?: CatalogDatabase;
}

@Module({})
export class CatalogsModule {
  static register(options: CatalogsModuleOptions = {}): DynamicModule {
    const config = loadConfig();
    const database = options.database ?? config.databaseEngine;
    const useDocumentDb = !config.useInMemory && database === 'documentdb';
    const persistenceModule = useDocumentDb
      ? [DocumentDBModule.forRootAsync()]
      : [];
    const repositoryProvider = config.useInMemory
      ? { provide: CATALOG_REPOSITORY, useClass: InMemoryCatalogRepository }
      : useDocumentDb
        ? {
          provide: CATALOG_REPOSITORY,
          inject: [getConnectionToken()],
          useFactory: (connection: Connection) => new DocumentDbCatalogRepository(connection)
        }
        : {
          provide: CATALOG_REPOSITORY,
          inject: [APP_CONFIG],
          useFactory: (appConfig: AppConfig) => new MongoCatalogRepository(appConfig)
        };

    return {
      module: CatalogsModule,
      imports: persistenceModule,
      controllers: [CatalogsController],
      providers: [
        { provide: APP_CONFIG, useFactory: loadConfig },
        repositoryProvider,
        { provide: AUDIT_PORT, useClass: NoopAuditAdapter },
        { provide: REGIONS_PORT, useClass: NoopRegionsAdapter },
        { provide: SEGMENTS_PORT, useClass: NoopSegmentsAdapter },
        { provide: OPERATION_JOURNAL, useClass: InMemoryOperationJournal },
        ListCatalogUseCase,
        RegisterCurrencyUseCase,
        UpdateCurrencyUseCase
      ],
      exports: [ListCatalogUseCase, RegisterCurrencyUseCase, UpdateCurrencyUseCase]
    };
  }
}
