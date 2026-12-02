export class InvalidAuditQueryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidAuditQueryError';
  }
}

export class AuditRequiredFailureError extends Error {
  constructor(operation: string) {
    super(`Audit is required for operation: ${operation}`);
    this.name = 'AuditRequiredFailureError';
  }
}

export class AuditRegistrationTimeoutError extends Error {
  constructor(timeoutMs: number) {
    super(`Audit registration exceeded the ${timeoutMs}ms timeout`);
    this.name = 'AuditRegistrationTimeoutError';
  }
}

export class DuplicateAuditEventError extends Error {
  constructor() {
    super('The audit event identifier has already been used');
    this.name = 'DuplicateAuditEventError';
  }
}
