import { Inject, Module } from '@nestjs/common';
import { DocumentDBModule } from '@gs/documentdb';
import { getConnectionToken } from '@nestjs/mongoose';
import type { Connection } from 'mongoose';
import { WINSTON_MODULE_NEST_PROVIDER } from 'nest-winston';
import { loadConfig, type AppConfig } from '../../config/config';
import { RegisterAuditEventUseCase } from './application/use-cases/register-audit-event.use-case';
import { QueryAuditEventsUseCase } from './application/use-cases/query-audit-events.use-case';
import { GetAuditEventUseCase } from './application/use-cases/get-audit-event.use-case';
import { AuditConsumerGuard, CorporateAuditConsumerAuthorization } from './infrastructure/audit-consumer.guard';
import { InMemoryAuditEventPersistenceAdapter } from './infrastructure/in-memory-audit.repository';
import { DocumentDbAuditRepository } from './infrastructure/documentdb-audit.repository';
import { MongoAuditRepository } from './infrastructure/mongo-audit.repository';
import { ServiceAuditIdentityAdapter } from './infrastructure/audit-identity.adapter';
import { InternalAuditPolicyAdapter } from './infrastructure/audit-policy.adapter';
import { LogbookBoundaryAdapter } from './infrastructure/logbook-boundary.adapter';
import { CorporateAuditLoggerAdapter } from './infrastructure/corporate-audit-logger.adapter';
import { AuditCoordinationPersistenceOperations, type CoordinationCollection, type HistoricalAuditCollection } from './infrastructure/audit-coordination.persistence';
import { InMemoryAuditCoordinationRepository } from './infrastructure/in-memory-audit-coordination.repository';
import { MongoAuditCoordinationRepository } from './infrastructure/mongo-audit-coordination.repository';
import { DocumentDbAuditCoordinationRepository } from './infrastructure/documentdb-audit-coordination.repository';
import { AuditCoordinationPolicyAdapter, SystemCoordinationClock } from './infrastructure/audit-coordination-policy.adapter';
import { PrepareAuditUseCase } from './application/use-cases/prepare-audit.use-case';
import { ConfirmAuditUseCase } from './application/use-cases/confirm-audit.use-case';
import { CancelAuditUseCase } from './application/use-cases/cancel-audit.use-case';
import { GetAuditCoordinationUseCase } from './application/use-cases/get-audit-coordination.use-case';
import { ReconcileAuditUseCase } from './application/use-cases/reconcile-audit.use-case';
import { LogbookController } from './presentation/logbook.controller';
import { LogbookEncryptionInterceptor } from './presentation/logbook-encryption.interceptor';
import {
  AUDIT_CONSUMER_AUTHORIZATION,
  AUDIT_EVENT_PERSISTENCE,
  AUDIT_EVENT_REGISTRATION,
  AUDIT_EVENT_LOOKUP,
  AUDIT_EVENT_QUERY,
  AUDIT_LOGGER,
  AUDIT_IDENTITY_RESOLVER,
  LOGBOOK_CONFIG,
  AUDIT_POLICY,
  LOGBOOK_BOUNDARY_ADAPTER,
  AUDIT_COORDINATION_REPOSITORY,
  AUDIT_COORDINATION_POLICY,
  AUDIT_COORDINATION_CLOCK
} from './tokens';

const logbookConfig = loadConfig();
const logbookPersistenceModule = !logbookConfig.useInMemory && logbookConfig.databaseEngine === 'documentdb'
  ? [DocumentDBModule.forRootAsync()]
  : [];
const logbookPersistenceProvider = logbookConfig.useInMemory
  ? {
    provide: AUDIT_EVENT_PERSISTENCE,
    useClass: InMemoryAuditEventPersistenceAdapter
  }
  : logbookConfig.databaseEngine === 'documentdb'
    ? {
      provide: AUDIT_EVENT_PERSISTENCE,
      inject: [getConnectionToken(), LOGBOOK_CONFIG],
      useFactory: (connection: Connection, config: AppConfig) => new DocumentDbAuditRepository(connection, config)
    }
    : {
      provide: AUDIT_EVENT_PERSISTENCE,
      inject: [LOGBOOK_CONFIG],
      useFactory: (config: AppConfig) => new MongoAuditRepository(config)
    };

const logbookPortAliases = [
  { provide: AUDIT_EVENT_REGISTRATION, useExisting: AUDIT_EVENT_PERSISTENCE },
  { provide: AUDIT_EVENT_QUERY, useExisting: AUDIT_EVENT_PERSISTENCE },
  { provide: AUDIT_EVENT_LOOKUP, useExisting: AUDIT_EVENT_PERSISTENCE }
];

const coordinationPersistenceProvider = logbookConfig.useInMemory
  ? {
    provide: AUDIT_COORDINATION_REPOSITORY,
    inject: [AUDIT_EVENT_PERSISTENCE],
    useFactory: (historical: ConstructorParameters<typeof InMemoryAuditCoordinationRepository>[0]) =>
      new InMemoryAuditCoordinationRepository(historical)
  }
  : logbookConfig.databaseEngine === 'documentdb'
    ? {
      provide: AUDIT_COORDINATION_REPOSITORY,
      inject: [getConnectionToken(), LOGBOOK_CONFIG],
      useFactory: (connection: Connection, config: AppConfig) =>
        new DocumentDbAuditCoordinationRepository(connection, config)
    }
    : {
      provide: AUDIT_COORDINATION_REPOSITORY,
      inject: [LOGBOOK_CONFIG],
      useFactory: (config: AppConfig) => new MongoAuditCoordinationRepository(config)
    };

@Module({
  imports: logbookPersistenceModule,
  controllers: [LogbookController],
  providers: [
    { provide: LOGBOOK_CONFIG, useFactory: loadConfig },
    {
      provide: LOGBOOK_BOUNDARY_ADAPTER,
      useClass: LogbookBoundaryAdapter
    },
    logbookPersistenceProvider,
    ...logbookPortAliases,
    coordinationPersistenceProvider,
    {
      provide: AUDIT_COORDINATION_POLICY,
      inject: [LOGBOOK_CONFIG],
      useFactory: (config: AppConfig) => new AuditCoordinationPolicyAdapter(config)
    },
    {
      provide: AUDIT_COORDINATION_CLOCK,
      useClass: SystemCoordinationClock
    },
    {
      provide: AUDIT_IDENTITY_RESOLVER,
      useClass: ServiceAuditIdentityAdapter
    },
    {
      provide: AUDIT_POLICY,
      useClass: InternalAuditPolicyAdapter
    },
    {
      provide: AUDIT_LOGGER,
      inject: [WINSTON_MODULE_NEST_PROVIDER],
      useFactory: (logger: ConstructorParameters<typeof CorporateAuditLoggerAdapter>[0]) =>
        new CorporateAuditLoggerAdapter(logger)
    },
    {
      provide: AUDIT_CONSUMER_AUTHORIZATION,
      inject: [LOGBOOK_CONFIG],
      useFactory: (config: AppConfig) =>
        new CorporateAuditConsumerAuthorization(config.auditAllowedConsumers)
    },
    {
      provide: RegisterAuditEventUseCase,
      useFactory: (
        registration: ConstructorParameters<typeof RegisterAuditEventUseCase>[0],
        identityResolver: ConstructorParameters<typeof RegisterAuditEventUseCase>[1],
        policy: ConstructorParameters<typeof RegisterAuditEventUseCase>[2],
        logger: ConstructorParameters<typeof RegisterAuditEventUseCase>[3]
      ) => new RegisterAuditEventUseCase(registration, identityResolver, policy, logger),
      inject: [AUDIT_EVENT_REGISTRATION, AUDIT_IDENTITY_RESOLVER, AUDIT_POLICY, AUDIT_LOGGER]
    },
    {
      provide: QueryAuditEventsUseCase,
      useFactory: (query: ConstructorParameters<typeof QueryAuditEventsUseCase>[0]) =>
        new QueryAuditEventsUseCase(query),
      inject: [AUDIT_EVENT_QUERY]
    },
    {
      provide: GetAuditEventUseCase,
      useFactory: (lookup: ConstructorParameters<typeof GetAuditEventUseCase>[0]) =>
        new GetAuditEventUseCase(lookup),
      inject: [AUDIT_EVENT_LOOKUP]
    },
    {
      provide: PrepareAuditUseCase,
      inject: [AUDIT_COORDINATION_REPOSITORY, AUDIT_COORDINATION_POLICY, AUDIT_COORDINATION_CLOCK],
      useFactory: (
        repository: ConstructorParameters<typeof PrepareAuditUseCase>[0],
        policy: ConstructorParameters<typeof PrepareAuditUseCase>[1],
        clock: ConstructorParameters<typeof PrepareAuditUseCase>[2]
      ) => new PrepareAuditUseCase(repository, policy, clock)
    },
    {
      provide: ConfirmAuditUseCase,
      inject: [AUDIT_COORDINATION_REPOSITORY, AUDIT_COORDINATION_POLICY, AUDIT_COORDINATION_CLOCK],
      useFactory: (
        repository: ConstructorParameters<typeof ConfirmAuditUseCase>[0],
        policy: ConstructorParameters<typeof ConfirmAuditUseCase>[1],
        clock: ConstructorParameters<typeof ConfirmAuditUseCase>[2]
      ) => new ConfirmAuditUseCase(repository, policy, clock)
    },
    {
      provide: CancelAuditUseCase,
      inject: [AUDIT_COORDINATION_REPOSITORY, AUDIT_COORDINATION_POLICY, AUDIT_COORDINATION_CLOCK],
      useFactory: (
        repository: ConstructorParameters<typeof CancelAuditUseCase>[0],
        policy: ConstructorParameters<typeof CancelAuditUseCase>[1],
        clock: ConstructorParameters<typeof CancelAuditUseCase>[2]
      ) => new CancelAuditUseCase(repository, policy, clock)
    },
    {
      provide: GetAuditCoordinationUseCase,
      inject: [AUDIT_COORDINATION_REPOSITORY, AUDIT_COORDINATION_POLICY, AUDIT_COORDINATION_CLOCK],
      useFactory: (
        repository: ConstructorParameters<typeof GetAuditCoordinationUseCase>[0],
        policy: ConstructorParameters<typeof GetAuditCoordinationUseCase>[1],
        clock: ConstructorParameters<typeof GetAuditCoordinationUseCase>[2]
      ) => new GetAuditCoordinationUseCase(repository, policy, clock)
    },
    {
      provide: ReconcileAuditUseCase,
      inject: [
        AUDIT_COORDINATION_REPOSITORY,
        AUDIT_COORDINATION_POLICY,
        AUDIT_COORDINATION_CLOCK,
        ConfirmAuditUseCase,
        CancelAuditUseCase
      ],
      useFactory: (
        repository: ConstructorParameters<typeof ReconcileAuditUseCase>[0],
        policy: ConstructorParameters<typeof ReconcileAuditUseCase>[1],
        clock: ConstructorParameters<typeof ReconcileAuditUseCase>[2],
        confirm: ConstructorParameters<typeof ReconcileAuditUseCase>[3],
        cancel: ConstructorParameters<typeof ReconcileAuditUseCase>[4]
      ) => new ReconcileAuditUseCase(repository, policy, clock, confirm, cancel)
    },
    AuditConsumerGuard,
    LogbookEncryptionInterceptor,
  ],
  exports: [
    LOGBOOK_BOUNDARY_ADAPTER,
    RegisterAuditEventUseCase,
    QueryAuditEventsUseCase,
    GetAuditEventUseCase,
    PrepareAuditUseCase,
    ConfirmAuditUseCase,
    CancelAuditUseCase,
    GetAuditCoordinationUseCase,
    ReconcileAuditUseCase,
    AUDIT_EVENT_QUERY,
    AUDIT_EVENT_LOOKUP
  ]
})
export class LogbookModule {}
