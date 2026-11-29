import {
  AuditEvent,
  type AuditAction,
  type AuditDocument
} from '../../domain/audit-event';
import type {
  AuditEventRegistrationPort,
  AuditIdentityContext,
  AuditIdentityResolverPort,
  AuditPolicyPort
} from '../ports';
import type { AuditRegistrationResult } from '../results';
import { AuditRequiredFailureError, DuplicateAuditEventError } from './audit-use-case-errors';

export interface RegisterAuditEventCommand {
  readonly id: string;
  readonly moduleId: string;
  readonly identityContext: AuditIdentityContext;
  readonly action: AuditAction;
  readonly description: string;
  readonly correlationId?: string;
  readonly previousState?: AuditDocument;
  readonly currentState?: AuditDocument;
}

export class RegisterAuditEventUseCase {
  constructor(
    private readonly registration: AuditEventRegistrationPort,
    private readonly identityResolver: AuditIdentityResolverPort,
    private readonly policy: AuditPolicyPort
  ) {}

  async execute(command: RegisterAuditEventCommand, operation: string): Promise<AuditRegistrationResult> {
    logExecution('started', {
      operation,
      command: {
        id: '[REDACTED]',
        moduleId: command.moduleId,
        identityContext: '[REDACTED]',
        action: command.action,
        description: '[REDACTED]',
        correlationId: command.correlationId === undefined ? undefined : '[REDACTED]',
        previousStatePresent: command.previousState !== undefined,
        currentStatePresent: command.currentState !== undefined
      }
    });

    const decision = await this.policy.getDecision(operation);
    logExecution('policy-resolved', { operation, decision });

    const identity = await this.identityResolver.resolve(command.identityContext);
    logExecution('identity-resolved', {
      operation,
      identity: {
        resolved: true,
        userId: '[REDACTED]',
        firstName: identity.firstName === undefined ? undefined : '[REDACTED]',
        paternalSurname: identity.paternalSurname === undefined ? undefined : '[REDACTED]',
        maternalSurname: identity.maternalSurname === undefined ? undefined : '[REDACTED]'
      }
    });

    const event = AuditEvent.create({
      id: command.id,
      moduleId: command.moduleId,
      identity,
      action: command.action,
      description: command.description,
      ...(command.correlationId === undefined ? {} : { correlationId: command.correlationId }),
      ...(command.previousState === undefined ? {} : { previousState: command.previousState }),
      ...(command.currentState === undefined ? {} : { currentState: command.currentState })
    });
    logExecution('event-created', {
      operation,
      event: {
        id: '[REDACTED]',
        moduleId: event.moduleId,
        identity: '[REDACTED]',
        action: event.action,
        description: '[REDACTED]',
        correlationId: event.correlationId === undefined ? undefined : '[REDACTED]',
        previousStatePresent: event.previousState !== undefined,
        currentStatePresent: event.currentState !== undefined
      }
    });

    try {
      const auditId = await this.registration.register(event);
      logExecution('persisted', { operation, auditId: '[REDACTED]' });
      return { status: 'recorded', auditId };
    } catch (error) {
      if (error instanceof DuplicateAuditEventError) throw error;
      logExecution('persistence-failed', {
        operation,
        criticality: decision.criticality,
        failureMode: decision.failureMode,
        errorType: error instanceof Error ? error.name : 'UnknownError'
      });
      if (decision.criticality === 'audit-required' || decision.failureMode === 'block') {
        throw new AuditRequiredFailureError(operation);
      }
      return { status: 'degraded' };
    }
  }
}

function logExecution(stage: string, details: Readonly<Record<string, unknown>>): void {
  console.info(JSON.stringify({
    component: 'RegisterAuditEventUseCase',
    stage,
    ...details
  }));
}
