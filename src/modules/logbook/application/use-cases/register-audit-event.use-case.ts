import {
  AuditEvent,
  InvalidAuditEventError,
  type AuditAction,
  type AuditDocument
} from '../../domain/audit-event';
import type {
  AuditEventRegistrationPort,
  AuditLoggerPort,
  AuditIdentityContext,
  AuditIdentityResolverPort,
  AuditPolicyPort
} from '../ports';
import type { AuditRegistrationResult } from '../results';
import { AuditRequiredFailureError, DuplicateAuditEventError } from './audit-use-case-errors';

export interface RegisterAuditEventCommand {
  readonly idempotencyKey: string;
  readonly consumerId: string;
  readonly moduleId: string;
  readonly identityContext: AuditIdentityContext;
  readonly action: AuditAction;
  readonly description: string;
  readonly correlationId: string;
  readonly previousState?: AuditDocument;
  readonly currentState?: AuditDocument;
}

export class RegisterAuditEventUseCase {
  constructor(
    private readonly registration: AuditEventRegistrationPort,
    private readonly identityResolver: AuditIdentityResolverPort,
    private readonly policy: AuditPolicyPort,
    private readonly logger: AuditLoggerPort
  ) {}

  async execute(command: RegisterAuditEventCommand, operation: string): Promise<AuditRegistrationResult> {
    const consumerId = command.consumerId;
    if (!consumerId) throw new InvalidAuditEventError('consumerId is required');

    this.logger.info('audit.registration.started', {
      operation,
      command: {
        idempotencyKey: '[REDACTED]',
        consumerId: '[REDACTED]',
        moduleId: command.moduleId,
        identityContext: '[REDACTED]',
        action: command.action,
        description: '[REDACTED]',
        correlationId: '[REDACTED]',
        previousStatePresent: command.previousState !== undefined,
        currentStatePresent: command.currentState !== undefined
      }
    });

    const decision = await this.policy.getDecision(operation);
    this.logger.info('audit.registration.policy-resolved', { operation, decision });

    const identity = await this.identityResolver.resolve(command.identityContext);
    this.logger.info('audit.registration.identity-resolved', {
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
      moduleId: command.moduleId,
      identity,
      action: command.action,
      description: command.description,
      idempotencyKey: command.idempotencyKey,
      correlationId: command.correlationId,
      ...(command.previousState === undefined ? {} : { previousState: command.previousState }),
      ...(command.currentState === undefined ? {} : { currentState: command.currentState })
    });
    this.logger.info('audit.registration.event-created', {
      operation,
      auditEvent: {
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
      const auditId = await this.registration.register(event, { consumerId });
      this.logger.info('audit.registration.persisted', { operation, auditId: '[REDACTED]' });
      return { status: 'recorded', auditId };
    } catch (error) {
      if (error instanceof DuplicateAuditEventError) throw error;
      this.logger.error('audit.registration.persistence-failed', {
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
