import type { AuditAction, AuditIdentity } from '../domain/audit-event';

export interface AuditEventSummary {
  readonly id: string;
  readonly moduleId: string;
  readonly identity: AuditIdentity;
  readonly action: AuditAction;
  readonly description: string;
  readonly hasDetails: boolean;
}

export interface AuditQueryResult<T> {
  readonly status: 200 | 404;
  readonly result?: T;
}

export interface AuditRegistrationResult {
  readonly status: 'recorded' | 'degraded';
  readonly auditId?: string;
}
