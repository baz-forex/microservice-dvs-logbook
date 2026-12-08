export class CoordinationFeatureDisabledError extends Error {
  constructor() {
    super('Audit coordination is not enabled');
    this.name = 'CoordinationFeatureDisabledError';
  }
}

export class CoordinationNotFoundError extends Error {
  constructor() {
    super('Audit coordination operation was not found');
    this.name = 'CoordinationNotFoundError';
  }
}

export class IdempotencyConflictError extends Error {
  constructor() {
    super('The idempotency key was used with different operation data');
    this.name = 'IdempotencyConflictError';
  }
}

export class CoordinationStateConflictError extends Error {
  constructor() {
    super('The audit coordination operation cannot change from its current state');
    this.name = 'CoordinationStateConflictError';
  }
}

export class CoordinationExpiredError extends Error {
  constructor() {
    super('The audit coordination reservation has expired');
    this.name = 'CoordinationExpiredError';
  }
}

export class AuditResultUnknownError extends Error {
  constructor() {
    super('The audit result is unknown');
    this.name = 'AuditResultUnknownError';
  }
}

export class CoordinationPersistenceError extends Error {
  constructor() {
    super('Audit coordination persistence is unavailable');
    this.name = 'CoordinationPersistenceError';
  }
}
