import { AuditEvent } from '../src/modules/logbook/domain/audit-event';
import type {
  AuditEventFilter,
  AuditEventLookupPort,
  AuditLoggerPort,
  AuditEventQueryPort,
  AuditEventRegistrationPort,
  AuditIdentityResolverPort,
  AuditPolicyDecision,
  AuditPolicyPort
} from '../src/modules/logbook/application/ports';
import { GetAuditEventUseCase } from '../src/modules/logbook/application/use-cases/get-audit-event.use-case';
import { QueryAuditEventsUseCase } from '../src/modules/logbook/application/use-cases/query-audit-events.use-case';
import {
  AuditRequiredFailureError,
  InvalidAuditQueryError
} from '../src/modules/logbook/application/use-cases/audit-use-case-errors';
import {
  RegisterAuditEventUseCase,
  type RegisterAuditEventCommand
} from '../src/modules/logbook/application/use-cases/register-audit-event.use-case';

const event = AuditEvent.create({
  id: '65a160800000000000000001',
  moduleId: 'TEF/DIVISAS',
  identity: { userId: 'synthetic-user' },
  action: 'EDITAR',
  description: 'Cambio sintético',
  currentState: { active: true }
});

const command: RegisterAuditEventCommand = {
  idempotencyKey: 'synthetic-idempotency-key',
  idConsumidor: 'synthetic-consumer',
  moduleId: 'TEF/DIVISAS',
  identityContext: { userId: 'synthetic-user', moduleId: 'TEF/DIVISAS' },
  action: 'REGISTRAR',
  description: 'Alta sintética',
  idCorrelacion: 'synthetic-correlation'
};

function policy(decision: Partial<AuditPolicyDecision> = {}): AuditPolicyPort {
  return {
    getDecision: async operation => ({
      operation,
      criticality: 'non-critical',
      failureMode: 'degrade',
      timeoutMs: 1000,
      maxAttempts: 1,
      ...decision
    })
  };
}

function auditLogger(): AuditLoggerPort {
  return {
    info: vi.fn(),
    error: vi.fn()
  };
}

describe('logbook use cases', () => {
  it('registers an event through separated ports', async () => {
    const registration: AuditEventRegistrationPort = {
      register: async (_event, context) => {
        expect(context).toEqual({ idConsumidor: 'synthetic-consumer' });
        return '65a160800000000000000002';
      }
    };
    const identity: AuditIdentityResolverPort = {
      resolve: async () => ({ userId: 'synthetic-user' })
    };
    const logger = auditLogger();
    const useCase = new RegisterAuditEventUseCase(registration, identity, policy(), logger);

    await expect(useCase.execute(command, 'synthetic-operation')).resolves.toEqual({
      status: 'recorded',
      auditId: '65a160800000000000000002'
    });
    expect(logger.info).toHaveBeenCalledWith('audit.registration.started', expect.objectContaining({
      operation: 'synthetic-operation',
      command: expect.objectContaining({
        idempotencyKey: '[REDACTED]',
        identityContext: '[REDACTED]',
        description: '[REDACTED]'
      })
    }));
    expect(logger.info).toHaveBeenCalledWith('audit.registration.persisted', {
      operation: 'synthetic-operation',
      auditId: '[REDACTED]'
    });
  });

  it('accepts a valid command without an input identifier', async () => {
    const registration: AuditEventRegistrationPort = { register: vi.fn(async () => '65a160800000000000000003') };
    const identity: AuditIdentityResolverPort = {
      resolve: vi.fn(async () => ({ userId: 'synthetic-user' }))
    };
    const useCase = new RegisterAuditEventUseCase(registration, identity, policy(), auditLogger());

    await expect(useCase.execute(command, 'synthetic-operation')).resolves.toEqual({
      status: 'recorded',
      auditId: '65a160800000000000000003'
    });
    expect(identity.resolve).toHaveBeenCalled();
    expect(registration.register).toHaveBeenCalled();
  });

  it('degrades non-critical audit failures and blocks required audit failures', async () => {
    const registration: AuditEventRegistrationPort = {
      register: async () => { throw new Error('synthetic storage failure'); }
    };
    const identity: AuditIdentityResolverPort = {
      resolve: async () => ({ userId: 'synthetic-user' })
    };
    const degraded = new RegisterAuditEventUseCase(registration, identity, policy(), auditLogger());
    await expect(degraded.execute(command, 'optional-operation')).resolves.toEqual({
      status: 'degraded'
    });

    const required = new RegisterAuditEventUseCase(
      registration,
      identity,
      policy({ criticality: 'audit-required', failureMode: 'block' }),
      auditLogger()
    );
    await expect(required.execute(command, 'required-operation')).rejects.toBeInstanceOf(AuditRequiredFailureError);
  });

  it('retries transient registration failures within the policy limit', async () => {
    let attempts = 0;
    const registration: AuditEventRegistrationPort = {
      register: async () => {
        attempts += 1;
        if (attempts === 1) throw new Error('synthetic transient failure');
        return '65a160800000000000000004';
      }
    };
    const logger = auditLogger();
    const useCase = new RegisterAuditEventUseCase(
      registration,
      { resolve: async () => ({ userId: 'synthetic-user' }) },
      policy({ maxAttempts: 2 }),
      logger
    );

    await expect(useCase.execute(command, 'retryable-operation')).resolves.toEqual({
      status: 'recorded',
      auditId: '65a160800000000000000004'
    });
    expect(attempts).toBe(2);
    expect(logger.info).toHaveBeenCalledWith('audit.registration.retry-scheduled', {
      operation: 'retryable-operation',
      attempt: 1,
      maxAttempts: 2,
      errorType: 'Error'
    });
  });

  it('degrades or blocks when registration exceeds the timeout', async () => {
    const registration: AuditEventRegistrationPort = {
      register: () => new Promise<string>(() => undefined)
    };
    const identity: AuditIdentityResolverPort = {
      resolve: async () => ({ userId: 'synthetic-user' })
    };
    const degradedLogger = auditLogger();

    const degraded = new RegisterAuditEventUseCase(
      registration,
      identity,
      policy({ timeoutMs: 5, maxAttempts: 1 }),
      degradedLogger
    );
    await expect(degraded.execute(command, 'timeout-optional-operation')).resolves.toEqual({
      status: 'degraded'
    });
    expect(degradedLogger.error).toHaveBeenCalledWith('audit.registration.persistence-failed', expect.objectContaining({
      operation: 'timeout-optional-operation',
      errorType: 'AuditRegistrationTimeoutError'
    }));

    const required = new RegisterAuditEventUseCase(
      registration,
      identity,
      policy({
        criticality: 'audit-required',
        failureMode: 'block',
        timeoutMs: 5,
        maxAttempts: 1
      }),
      auditLogger()
    );
    await expect(required.execute(command, 'timeout-required-operation'))
      .rejects.toBeInstanceOf(AuditRequiredFailureError);
  });

  it('returns 200 with summaries and 404 when no filtered events exist', async () => {
    const query: AuditEventQueryPort = {
      findByFilters: async (_filter: AuditEventFilter) => [event]
    };
    const useCase = new QueryAuditEventsUseCase(query);
    await expect(useCase.execute({ moduleId: 'TEF/DIVISAS' })).resolves.toMatchObject({
      status: 200,
      result: [{ id: '65a160800000000000000001', hasDetails: true }]
    });

    const empty = new QueryAuditEventsUseCase({
      findByFilters: async () => []
    });
    await expect(empty.execute({ moduleId: 'TEF/DIVISAS' })).resolves.toEqual({ status: 404 });
  });

  it('returns 200/404 for lookup and rejects query syntax', async () => {
    const lookup: AuditEventLookupPort = {
      findById: async id => id === '65a160800000000000000001' ? event : undefined
    };
    const useCase = new GetAuditEventUseCase(lookup);
    await expect(useCase.execute('65a160800000000000000001')).resolves.toEqual({ status: 200, result: event });
    await expect(useCase.execute('65a160800000000000000009')).resolves.toEqual({ status: 404 });
    await expect(useCase.execute('2024-01-01T10:00:00.000')).rejects.toBeInstanceOf(InvalidAuditQueryError);

    const query = new QueryAuditEventsUseCase({ findByFilters: async () => [] });
    await expect(query.execute({ moduleId: 'TEF.$where' })).rejects.toBeInstanceOf(InvalidAuditQueryError);
  });
});
