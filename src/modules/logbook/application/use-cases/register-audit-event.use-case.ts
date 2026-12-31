import {
  AuditEvent,
  InvalidAuditEventError,
  type AuditAction,
  type AuditDocument,
} from "../../domain/audit-event";
import type {
  AuditEventRegistrationPort,
  AuditLoggerPort,
  AuditIdentityContext,
  AuditIdentityResolverPort,
  AuditPolicyPort,
} from "../ports";
import type { AuditRegistrationResult } from "../results";
import {
  AuditRegistrationTimeoutError,
  AuditRequiredFailureError,
  DuplicateAuditEventError,
} from "./audit-use-case-errors";

export interface RegisterAuditEventCommand {
  readonly idempotencyKey: string;
  readonly idConsumidor: string;
  readonly moduleId: string;
  readonly identityContext: AuditIdentityContext;
  readonly action: AuditAction;
  readonly description: string;
  readonly idCorrelacion: string;
  readonly previousState?: AuditDocument;
  readonly currentState?: AuditDocument;
}

export class RegisterAuditEventUseCase {
  constructor(
    private readonly registration: AuditEventRegistrationPort,
    private readonly identityResolver: AuditIdentityResolverPort,
    private readonly policy: AuditPolicyPort,
    private readonly logger: AuditLoggerPort,
  ) {}

  async execute(
    command: RegisterAuditEventCommand,
    operation: string,
  ): Promise<AuditRegistrationResult> {
    const idConsumidor = command.idConsumidor;
    if (!idConsumidor)
      throw new InvalidAuditEventError("idConsumidor is required");
    const decision = await this.policy.getDecision(operation);
    const identity = await this.identityResolver.resolve(
      command.identityContext,
    );
    const event = AuditEvent.create({
      moduleId: command.moduleId,
      identity,
      action: command.action,
      description: command.description,
      idempotencyKey: command.idempotencyKey,
      idCorrelacion: command.idCorrelacion,
      ...(command.previousState === undefined
        ? {}
        : { previousState: command.previousState }),
      ...(command.currentState === undefined
        ? {}
        : { currentState: command.currentState }),
    });

    try {
      const auditId = await this.registerWithPolicy(
        event,
        idConsumidor,
        operation,
        decision.timeoutMs,
        decision.maxAttempts,
      );
      return { status: "recorded", auditId };
    } catch (error) {
      if (error instanceof DuplicateAuditEventError) throw error;
      if (
        decision.criticality === "audit-required" ||
        decision.failureMode === "block"
      ) {
        throw new AuditRequiredFailureError(operation);
      }
      return { status: "degraded" };
    }
  }

  private async registerWithPolicy(
    event: AuditEvent,
    idConsumidor: string,
    operation: string,
    timeoutMs: number,
    maxAttempts: number,
  ): Promise<string> {
    if (!Number.isInteger(timeoutMs) || timeoutMs <= 0) {
      throw new Error("Audit timeout must be a positive integer");
    }
    if (!Number.isInteger(maxAttempts) || maxAttempts <= 0) {
      throw new Error("Audit maxAttempts must be a positive integer");
    }

    let lastError: unknown;
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        return await withTimeout(
          () => this.registration.register(event, { idConsumidor }),
          timeoutMs,
        );
      } catch (error) {
        if (error instanceof DuplicateAuditEventError) throw error;
        lastError = error;
        if (attempt < maxAttempts) {
          this.logger.info("audit.registration.retry-scheduled", {
            operation,
            attempt,
            maxAttempts,
            errorType: error instanceof Error ? error.name : "UnknownError",
          });
        }
      }
    }

    throw lastError ?? new Error("Audit registration failed");
  }
}

async function withTimeout<T>(
  operation: () => Promise<T>,
  timeoutMs: number,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      operation(),
      new Promise<T>((_, reject) => {
        timer = setTimeout(
          () => reject(new AuditRegistrationTimeoutError(timeoutMs)),
          timeoutMs,
        );
      }),
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}
