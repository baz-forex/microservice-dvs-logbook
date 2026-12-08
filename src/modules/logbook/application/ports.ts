import type {
  AuditDocument,
  AuditEvent,
  AuditIdentity
} from '../domain/audit-event';

export interface AuditEventRegistrationPort {
  register(event: AuditEvent, context: AuditRegistrationContext): Promise<string>;
}

export interface AuditRegistrationContext {
  readonly idConsumidor: string;
}

export interface AuditEventFilter {
  readonly moduleId: string;
  readonly startDate?: string;
  readonly endDate?: string;
  readonly userId?: string;
}

export interface AuditEventQueryPort {
  findByFilters(filter: AuditEventFilter): Promise<readonly AuditEvent[]>;
}

export interface AuditEventLookupPort {
  findById(id: string): Promise<AuditEvent | undefined>;
}

export interface AuditEventPersistencePort
  extends AuditEventRegistrationPort, AuditEventQueryPort, AuditEventLookupPort {}

export interface AuditIdentityContext {
  readonly userId?: string;
  readonly firstName?: string;
  readonly paternalSurname?: string;
  readonly maternalSurname?: string;
  readonly moduleId?: string;
}

export interface AuditConsumerPrincipal {
  readonly idConsumidor: string;
}

export interface AuditAuthorizationContext {
  readonly candidateIdConsumidor: string | undefined;
}

export interface AuditConsumerAuthorizationPort {
  authorize(context: AuditAuthorizationContext): Promise<AuditConsumerPrincipal>;
}

export interface AuditIdentityResolverPort {
  resolve(context: AuditIdentityContext): Promise<AuditIdentity>;
}

export type AuditOperationCriticality = 'audit-required' | 'non-critical';
export type AuditFailureMode = 'block' | 'degrade';

export interface AuditPolicyDecision {
  readonly operation: string;
  readonly criticality: AuditOperationCriticality;
  readonly failureMode: AuditFailureMode;
  readonly timeoutMs: number;
  readonly maxAttempts: number;
}

export interface AuditPolicyPort {
  getDecision(operation: string): Promise<AuditPolicyDecision>;
}

export interface AuditLoggerPort {
  info(event: string, metadata: Readonly<Record<string, unknown>>): void;
  error(event: string, metadata: Readonly<Record<string, unknown>>): void;
}

export interface AuditEventInput {
  readonly id?: string;
  readonly moduleId: string;
  readonly identity: AuditIdentity;
  readonly action: AuditEvent['action'];
  readonly description: string;
  readonly idempotencyKey?: string;
  readonly previousState?: AuditDocument;
  readonly currentState?: AuditDocument;
}
