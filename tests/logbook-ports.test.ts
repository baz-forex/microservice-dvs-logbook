import type {
  AuditEventFilter,
  AuditEventLookupPort,
  AuditEventQueryPort,
  AuditEventRegistrationPort,
  AuditIdentityResolverPort,
  AuditPolicyPort
} from '../src/modules/logbook/application/ports';
import type { AuditEvent } from '../src/modules/logbook/domain/audit-event';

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
    expect(policy).toHaveProperty('getDecision');
  });
});
