import type {
  AuditEventFilter,
  AuditEventLookupPort,
  AuditEventQueryPort,
  AuditEventRegistrationPort,
  AuditConsumerAuthorizationPort,
  AuditIdentityResolverPort,
  AuditPolicyPort
} from '../src/modules/logbook/application/ports';
import type { AuditEvent } from '../src/modules/logbook/domain/audit-event';
import { CorporateAuditLoggerAdapter } from '../src/modules/logbook/infrastructure/corporate-audit-logger.adapter';
import type { LoggerService } from '@nestjs/common';

describe('logbook application ports', () => {
  it('keeps registration, queries, identity, and policy as separate contracts', () => {
    const registration: AuditEventRegistrationPort = {
      register: async (_event: AuditEvent) => 'synthetic-audit-id'
    };
    const query: AuditEventQueryPort = {
      findByFilters: async (_filter: AuditEventFilter) => []
    };
    const lookup: AuditEventLookupPort = {
      findById: async (_id: string) => undefined
    };
    const identity: AuditIdentityResolverPort = {
      resolve: async (_context) => ({ userId: 'synthetic-user' })
    };
    const authorization: AuditConsumerAuthorizationPort = {
      authorize: async context => ({ idConsumidor: context.candidateIdConsumidor ?? 'synthetic-consumer' })
    };
    const policy: AuditPolicyPort = {
      getDecision: async operation => ({
        operation,
        criticality: 'non-critical',
        failureMode: 'degrade',
        timeoutMs: 1000,
        maxAttempts: 1
      })
    };

    expect(registration).toHaveProperty('register');
    expect(query).toHaveProperty('findByFilters');
    expect(lookup).toHaveProperty('findById');
    expect(identity).toHaveProperty('resolve');
    expect(authorization).toHaveProperty('authorize');
    expect(policy).toHaveProperty('getDecision');
  });

  it('adapts structured application logs to the injected Nest logger', () => {
    const log = vi.fn();
    const error = vi.fn();
    const nestLogger = {
      log,
      error
    } as unknown as LoggerService;
    const adapter = new CorporateAuditLoggerAdapter(nestLogger);

    adapter.info('audit.registration.persisted', {
      operation: 'synthetic-operation',
      idCorrelacion: 'synthetic-correlation',
      token: 'synthetic-token',
      snapshot: { secret: 'synthetic-secret' }
    });
    adapter.error('audit.registration.persistence-failed', { errorType: 'Error' });

    expect(nestLogger.log).toHaveBeenCalledWith(
      '{"component":"logbook","event":"audit.registration.persisted","operation":"synthetic-operation","idCorrelacion":"synthetic-correlation"}'
    );
    expect(nestLogger.error).toHaveBeenCalledWith(
      '{"component":"logbook","event":"audit.registration.persistence-failed","errorType":"Error"}'
    );
    expect(JSON.stringify(log.mock.calls)).not.toContain('synthetic-token');
    expect(JSON.stringify(log.mock.calls)).not.toContain('synthetic-secret');
  });
});
