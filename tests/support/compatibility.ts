import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

export interface CompatibilityResponse {
  status: number;
  headers: Record<string, unknown>;
  body: unknown;
}

export interface CompatibilityExpectation {
  status: number;
  headers?: Record<string, string>;
  absentHeaders?: string[];
  body?: unknown;
  absentBodyFields?: string[];
  bodyType?: string;
}

export interface CompatibilityScenario {
  id: string;
  request: {
    method: string;
    path: string;
    headers?: string[];
    body?: string | Record<string, unknown>;
  };
  expected: CompatibilityExpectation;
}

export interface CompatibilityFixture {
  subject: string;
  scenarios: Record<string, CompatibilityScenario>;
  uriVersioning: {
    supportedPath?: string;
    supportedPathTemplate?: string;
    unsupportedPath?: string;
    unsupportedPathTemplate?: string;
    unsupportedExpected: CompatibilityExpectation;
  };
  serialization: {
    options: Record<string, unknown>;
  };
}

export interface CompatibilityOptions {
  context?: Record<string, string>;
}

export class CompatibilityError extends Error {
  constructor(
    public readonly subject: string,
    public readonly field: string,
    detail: string,
  ) {
    super(`Compatibilidad [${subject}] ${field}: ${detail}`);
    this.name = 'CompatibilityError';
  }
}

const PLACEHOLDER_PATTERN = /^\$\{([A-Za-z0-9_]+)\}$/;

const PLACEHOLDER_VALIDATORS: Record<
  string,
  { pattern: RegExp; description: string; consistent: boolean; minLength?: number }
> = {
  correlationId: {
    pattern: /^.+$/,
    description: 'identificador de correlación no vacío',
    consistent: true,
  },
  folioObjectId: {
    pattern: /^[0-9a-f]{24}$/i,
    description: 'ObjectId de 24 caracteres hexadecimales',
    consistent: true,
  },
  objectId: {
    pattern: /^[0-9a-f]{24}$/i,
    description: 'ObjectId de 24 caracteres hexadecimales',
    consistent: true,
  },
  folioUuid: {
    pattern: /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    description: 'UUID',
    consistent: true,
  },
  internalCorrelationUuid: {
    pattern: /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    description: 'UUID',
    consistent: true,
  },
  ciphertext: {
    pattern: /^[A-Za-z0-9+/_-]+={0,2}$/,
    description: 'cifrado sintético no determinista',
    consistent: false,
    minLength: 24,
  },
};

interface ComparisonState {
  subject: string;
  context: Record<string, string>;
  resolved: Map<string, string>;
}

export function loadCompatibilityFixture(subject: string): CompatibilityFixture {
  const relativeFixture = path.join(
    'microservice-dvs-template',
    'docs',
    'migration',
    'fixtures',
    `${subject}.json`,
  );
  const candidates = [
    path.resolve(process.cwd(), '..', relativeFixture),
    path.resolve(process.cwd(), relativeFixture),
    path.resolve(process.cwd(), '..', '..', relativeFixture),
  ];
  const fixturePath = candidates.find(candidate => existsSync(candidate));
  if (!fixturePath) {
    throw new Error(
      `No se encontró el fixture compartido ${subject}.json. Rutas buscadas: ${candidates.join(', ')}`,
    );
  }
  return JSON.parse(readFileSync(fixturePath, 'utf8')) as CompatibilityFixture;
}

export function compareCompatibilityResponse(
  subject: string,
  expected: CompatibilityExpectation,
  actual: CompatibilityResponse,
  options: CompatibilityOptions = {},
): void {
  const state: ComparisonState = {
    subject,
    context: options.context ?? {},
    resolved: new Map(),
  };

  if (actual.status !== expected.status) {
    fail(state, 'status', `esperado ${expected.status} y recibido ${actual.status}`);
  }

  const actualHeaders = normalizeHeaders(actual.headers);
  for (const name of expected.absentHeaders ?? []) {
    const key = name.toLowerCase();
    if (actualHeaders[key] !== undefined) {
      fail(
        state,
        `headers.${key}`,
        `header no esperado presente con valor ${formatValue(actualHeaders[key])}`,
      );
    }
  }

  for (const [name, expectedValue] of Object.entries(expected.headers ?? {})) {
    const key = name.toLowerCase();
    const actualValue = actualHeaders[key];
    if (actualValue === undefined) {
      fail(state, `headers.${key}`, `header faltante; esperado ${formatValue(expectedValue)}`);
    }
    compareValue(state, `headers.${key}`, expectedValue, actualValue);
  }

  if (expected.bodyType === 'binary') {
    compareBinaryBody(state, expected.body, actual.body);
    return;
  }

  const body = actual.body;
  if (body !== null && typeof body === 'object' && !Array.isArray(body)) {
    const bodyRecord = body as Record<string, unknown>;
    for (const field of expected.absentBodyFields ?? []) {
      if (Object.prototype.hasOwnProperty.call(bodyRecord, field)) {
        fail(state, `body.${field}`, 'campo no esperado presente en el cuerpo');
      }
    }
  }

  compareValue(state, 'body', expected.body, body);
}

function normalizeHeaders(headers: Record<string, unknown>): Record<string, unknown> {
  const normalized: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(headers)) {
    if (value !== undefined) normalized[name.toLowerCase()] = value;
  }
  return normalized;
}

function compareBinaryBody(
  state: ComparisonState,
  expectedBody: unknown,
  actualBody: unknown,
): void {
  if (expectedBody === undefined) return;
  const expectedPrefix = String(expectedBody);
  if (typeof actualBody === 'string') {
    if (!actualBody.startsWith(expectedPrefix)) {
      fail(state, 'body', `esperado prefijo binario ${formatValue(expectedPrefix)} y recibido ${formatValue(actualBody.slice(0, expectedPrefix.length))}`);
    }
    return;
  }
  if (actualBody instanceof Uint8Array) {
    const actualPrefix = Buffer.from(actualBody.subarray(0, expectedPrefix.length)).toString('utf8');
    if (actualPrefix !== expectedPrefix) {
      fail(state, 'body', `esperado prefijo binario ${formatValue(expectedPrefix)} y recibido ${formatValue(actualPrefix)}`);
    }
    return;
  }
  fail(state, 'body', `esperado cuerpo binario y recibido ${formatValue(actualBody)}`);
}

function compareValue(
  state: ComparisonState,
  field: string,
  expected: unknown,
  actual: unknown,
): void {
  if (typeof expected === 'string') {
    const placeholder = expected.match(PLACEHOLDER_PATTERN);
    if (placeholder) {
      matchPlaceholder(state, field, placeholder[1]!, actual);
      return;
    }
    if (typeof actual !== 'string' || actual !== expected) {
      fail(state, field, `esperado ${formatValue(expected)} y recibido ${formatValue(actual)}`);
    }
    return;
  }

  if (expected === null || typeof expected !== 'object') {
    if (!Object.is(actual, expected)) {
      fail(state, field, `esperado ${formatValue(expected)} y recibido ${formatValue(actual)}`);
    }
    return;
  }

  if (Array.isArray(expected)) {
    if (!Array.isArray(actual)) {
      fail(state, field, `esperado arreglo y recibido ${formatValue(actual)}`);
    }
    if (expected.length !== actual.length) {
      fail(
        state,
        field,
        `esperaba ${expected.length} elementos y recibió ${actual.length}`,
      );
    }
    expected.forEach((item, index) => {
      compareValue(state, `${field}[${index}]`, item, actual[index]);
    });
    return;
  }

  if (actual === null || typeof actual !== 'object' || Array.isArray(actual)) {
    fail(state, field, `esperado objeto y recibido ${formatValue(actual)}`);
  }

  const expectedRecord = expected as Record<string, unknown>;
  const actualRecord = actual as Record<string, unknown>;
  for (const key of Object.keys(expectedRecord)) {
    if (!Object.prototype.hasOwnProperty.call(actualRecord, key)) {
      fail(state, `${field}.${key}`, `campo faltante; esperado ${formatValue(expectedRecord[key])}`);
    }
    compareValue(state, `${field}.${key}`, expectedRecord[key], actualRecord[key]);
  }
  for (const key of Object.keys(actualRecord)) {
    if (!Object.prototype.hasOwnProperty.call(expectedRecord, key)) {
      fail(state, `${field}.${key}`, `campo no esperado con valor ${formatValue(actualRecord[key])}`);
    }
  }
}

function matchPlaceholder(
  state: ComparisonState,
  field: string,
  name: string,
  actual: unknown,
): void {
  const validator = PLACEHOLDER_VALIDATORS[name];
  if (!validator) {
    fail(state, field, `placeholder no declarado: \${${name}}`);
  }
  if (typeof actual !== 'string') {
    fail(state, field, `esperaba cadena para \${${name}} y recibió ${formatValue(actual)}`);
  }

  const expectedContextValue = state.context[name];
  if (expectedContextValue !== undefined) {
    if (actual !== expectedContextValue) {
      fail(
        state,
        field,
        `esperaba ${formatValue(expectedContextValue)} para \${${name}} y recibió ${formatValue(actual)}`,
      );
    }
  } else if (!validator.pattern.test(actual) || actual.length < (validator.minLength ?? 0)) {
    fail(
      state,
      field,
      `valor incompatible con \${${name}} (${validator.description}): ${formatValue(actual)}`,
    );
  }

  if (validator.consistent) {
    const previous = state.resolved.get(name);
    if (previous !== undefined && previous !== actual) {
      fail(
        state,
        field,
        `valor inconsistente para \${${name}}: ${formatValue(previous)} vs ${formatValue(actual)}`,
      );
    }
    state.resolved.set(name, actual);
  }
}

function fail(state: ComparisonState, field: string, detail: string): never {
  throw new CompatibilityError(state.subject, field, detail);
}

function formatValue(value: unknown): string {
  if (typeof value === 'string') return JSON.stringify(value);
  if (value === undefined) return 'undefined';
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}
