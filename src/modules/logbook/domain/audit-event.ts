export const AUDIT_ACTIONS = ['CONSULTAR', 'REGISTRAR', 'EDITAR', 'ELIMINAR'] as const;
export type AuditAction = typeof AUDIT_ACTIONS[number];

export const AUDIT_LIMITS = {
  identifier: 255,
  module: 255,
  userIdentifier: 255,
  personName: 255,
  description: 4000,
  documentKey: 120,
  documentString: 4000,
  documentEntries: 1000,
  documentDepth: 8,
  documentCharacters: 65536
} as const;

export function isObjectIdHex(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9a-f]{24}$/iu.test(value);
}

export type AuditValue =
  | string
  | number
  | boolean
  | null
  | readonly AuditValue[]
  | { readonly [key: string]: AuditValue };

export type AuditDocument = { readonly [key: string]: AuditValue };

export interface AuditIdentity {
  readonly userId: string;
  readonly firstName?: string;
  readonly paternalSurname?: string;
  readonly maternalSurname?: string;
}

export interface AuditEventProperties {
  readonly id?: string;
  readonly moduleId: string;
  readonly identity: AuditIdentity;
  readonly action: AuditAction;
  readonly description: string;
  readonly idempotencyKey?: string;
  readonly idCorrelacion?: string;
  readonly previousState?: AuditDocument;
  readonly currentState?: AuditDocument;
}

export class InvalidAuditEventError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidAuditEventError';
  }
}

export class AuditEvent {
  readonly id: string | undefined;
  readonly moduleId: string;
  readonly identity: AuditIdentity;
  readonly action: AuditAction;
  readonly description: string;
  readonly idempotencyKey: string | undefined;
  readonly idCorrelacion: string | undefined;
  readonly previousState: AuditDocument | undefined;
  readonly currentState: AuditDocument | undefined;

  private constructor(properties: AuditEventProperties) {
    if (properties.id !== undefined) {
      const id = validateText(properties.id, 'id', AUDIT_LIMITS.identifier, false);
      if (!isObjectIdHex(id)) {
        throw new InvalidAuditEventError('id must be a valid ObjectId hexadecimal string');
      }
      this.id = id;
    }
    this.moduleId = validateModule(properties.moduleId);
    this.identity = validateIdentity(properties.identity);
    this.action = validateAction(properties.action);
    this.description = validateText(properties.description, 'description', AUDIT_LIMITS.description, false);
    this.idempotencyKey = properties.idempotencyKey === undefined
      ? undefined
      : validateText(properties.idempotencyKey, 'idempotencyKey', AUDIT_LIMITS.identifier, false);
    this.idCorrelacion = properties.idCorrelacion === undefined
      ? undefined
      : validateText(properties.idCorrelacion, 'idCorrelacion', AUDIT_LIMITS.identifier, false);
    this.previousState = validateAuditDocument(properties.previousState, 'previousState');
    this.currentState = validateAuditDocument(properties.currentState, 'currentState');

    Object.freeze(this);
  }

  static create(properties: AuditEventProperties): AuditEvent {
    return new AuditEvent(properties);
  }

  withId(id: string): AuditEvent {
    return AuditEvent.create({
      id,
      moduleId: this.moduleId,
      identity: this.identity,
      action: this.action,
      description: this.description,
      ...(this.idempotencyKey === undefined ? {} : { idempotencyKey: this.idempotencyKey }),
      ...(this.idCorrelacion === undefined ? {} : { idCorrelacion: this.idCorrelacion }),
      ...(this.previousState === undefined ? {} : { previousState: this.previousState }),
      ...(this.currentState === undefined ? {} : { currentState: this.currentState })
    });
  }

  get hasDetails(): boolean {
    return this.previousState !== undefined || this.currentState !== undefined;
  }
}

function validateIdentity(identity: AuditIdentity): AuditIdentity {
  if (!identity || typeof identity !== 'object') {
    throw new InvalidAuditEventError('identity is required');
  }

  const validated: AuditIdentity = {
    userId: validateText(identity.userId, 'identity.userId', AUDIT_LIMITS.userIdentifier, false),
    ...(identity.firstName === undefined
      ? {}
      : { firstName: validateText(identity.firstName, 'identity.firstName', AUDIT_LIMITS.personName, true) }),
    ...(identity.paternalSurname === undefined
      ? {}
      : { paternalSurname: validateText(identity.paternalSurname, 'identity.paternalSurname', AUDIT_LIMITS.personName, true) }),
    ...(identity.maternalSurname === undefined
      ? {}
      : { maternalSurname: validateText(identity.maternalSurname, 'identity.maternalSurname', AUDIT_LIMITS.personName, true) })
  };

  return Object.freeze(validated);
}

function validateAction(action: AuditAction): AuditAction {
  if (!AUDIT_ACTIONS.includes(action)) {
    throw new InvalidAuditEventError('action is not supported');
  }
  return action;
}

function validateModule(moduleId: string): string {
  const value = validateText(moduleId, 'moduleId', AUDIT_LIMITS.module, false);
  if (!/^[\p{L}\p{N}][\p{L}\p{N}/_-]*$/u.test(value)) {
    throw new InvalidAuditEventError('moduleId has an invalid format');
  }
  return value;
}

function validateText(value: string, field: string, maxLength: number, allowEmpty: boolean): string {
  if (typeof value !== 'string') {
    throw new InvalidAuditEventError(`${field} must be a string`);
  }

  const normalized = value.trim();
  if (!allowEmpty && normalized.length === 0) {
    throw new InvalidAuditEventError(`${field} is required`);
  }
  if (normalized.length > maxLength) {
    throw new InvalidAuditEventError(`${field} exceeds the maximum length`);
  }
  if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/u.test(normalized)) {
    throw new InvalidAuditEventError(`${field} contains control characters`);
  }
  if (/[${}]/u.test(normalized)) {
    throw new InvalidAuditEventError(`${field} contains prohibited syntax`);
  }
  return normalized;
}

export function validateAuditDocument(document: AuditDocument | undefined, field = 'document'): AuditDocument | undefined {
  if (document === undefined) return undefined;
  if (!document || typeof document !== 'object' || Array.isArray(document)) {
    throw new InvalidAuditEventError(`${field} must be an object`);
  }

  const cloned = cloneValue(document, `${field}`, 0, new WeakSet<object>());
  const serialized = JSON.stringify(cloned);
  if (serialized.length > AUDIT_LIMITS.documentCharacters) {
    throw new InvalidAuditEventError(`${field} exceeds the maximum size`);
  }
  return cloned as AuditDocument;
}

function cloneValue(value: AuditValue, field: string, depth: number, seen: WeakSet<object>): AuditValue {
  if (depth > AUDIT_LIMITS.documentDepth) {
    throw new InvalidAuditEventError(`${field} exceeds the maximum depth`);
  }

  if (typeof value === 'string') {
    if (value.length > AUDIT_LIMITS.documentString || /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/u.test(value)) {
      throw new InvalidAuditEventError(`${field} contains an invalid string`);
    }
    return value;
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new InvalidAuditEventError(`${field} contains an invalid number`);
    return value;
  }
  if (value === null || typeof value === 'boolean') return value;

  if (typeof value !== 'object') {
    throw new InvalidAuditEventError(`${field} contains an unsupported value`);
  }
  if (seen.has(value)) {
    throw new InvalidAuditEventError(`${field} contains a cyclic value`);
  }
  seen.add(value);

  if (Array.isArray(value)) {
    if (value.length > AUDIT_LIMITS.documentEntries) {
      throw new InvalidAuditEventError(`${field} contains too many items`);
    }
    const clonedArray = value.map((item, index) => cloneValue(item, `${field}[${index}]`, depth + 1, seen));
    seen.delete(value);
    return Object.freeze(clonedArray);
  }

  const record = value as { readonly [key: string]: AuditValue };
  const keys = Object.keys(record);
  if (keys.length > AUDIT_LIMITS.documentEntries) {
    throw new InvalidAuditEventError(`${field} contains too many fields`);
  }
  const cloned: Record<string, AuditValue> = {};
  for (const key of keys) {
    if (
      key.length === 0 ||
      key.length > AUDIT_LIMITS.documentKey ||
      key.startsWith('$') ||
      key.includes('.') ||
      /authorization|password|passwd|secret|token|credential|private.?key|jwt|cookie|session|api.?key|email|phone|telephone|address|ssn|curp|rfc|clabe|iban|card|cvv|account|balance|monto|saldo/iu.test(key) ||
      /[\u0000-\u001F\u007F]/u.test(key)
    ) {
      throw new InvalidAuditEventError(`${field} contains an invalid key`);
    }
    const item = record[key];
    if (item === undefined) {
      throw new InvalidAuditEventError(`${field} contains an unsupported value`);
    }
    cloned[key] = cloneValue(item, `${field}.${key}`, depth + 1, seen);
  }
  seen.delete(value);
  return Object.freeze(cloned);
}
