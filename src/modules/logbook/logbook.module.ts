import { CanActivate, ExecutionContext, Inject, Injectable, Module } from '@nestjs/common';
import { FailedProxyAuthException, ProxyAuthGuard } from '@gs/proxy';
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
import { LogbookController } from './presentation/logbook.controller';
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
  LOGBOOK_BOUNDARY_ADAPTER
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

@Injectable()
class SyntheticLogbookProxyAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<{ header?: (name: string) => string | undefined }>();
    if (request.header?.('token') === 'synthetic-token') return true;
    throw new FailedProxyAuthException();
  }
}

const proxyAuthProvider = loadConfig().nodeEnv === 'test'
  ? { provide: ProxyAuthGuard, useClass: SyntheticLogbookProxyAuthGuard }
  : ProxyAuthGuard;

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
    AuditConsumerGuard,
    proxyAuthProvider
  ],
  exports: [
    LOGBOOK_BOUNDARY_ADAPTER,
    RegisterAuditEventUseCase,
    QueryAuditEventsUseCase,
    GetAuditEventUseCase,
    AUDIT_EVENT_QUERY,
    AUDIT_EVENT_LOOKUP
  ]
})
export class LogbookModule {}
