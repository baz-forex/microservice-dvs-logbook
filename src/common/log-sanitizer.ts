const REDACTED_VALUE = '[REDACTED]';

const ALLOWED_OPERATIONAL_KEYS = new Set([
  'operation',
  'status',
  'statusCode',
  'latency',
  'latencyMs',
  'durationMs',
  'outcome',
  'result',
  'redactionResult',
  'errorType',
  'decision',
  'criticality',
  'failureMode',
  'attempt',
  'maxAttempts',
  'previousStatePresent',
  'currentStatePresent',
  'resolved',
  'state',
  'reconciliationState',
  'idCorrelacion'
]);

const MAX_LOG_STRING_LENGTH = 256;
const MAX_LOG_KEYS = 24;

export function sanitizeOperationalMetadata(
  metadata: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  const sanitized: Record<string, unknown> = {};
  let count = 0;

  for (const [key, value] of Object.entries(metadata)) {
    if (!ALLOWED_OPERATIONAL_KEYS.has(key) || count >= MAX_LOG_KEYS) continue;
    const safeValue = sanitizeOperationalValue(value);
    if (safeValue !== undefined) {
      sanitized[key] = safeValue;
      count += 1;
    }
  }

  return sanitized;
}

function sanitizeOperationalValue(value: unknown): string | number | boolean | undefined {
  if (typeof value === 'string') {
    return value.slice(0, MAX_LOG_STRING_LENGTH);
  }
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  return undefined;
}

export { MAX_LOG_KEYS, MAX_LOG_STRING_LENGTH, REDACTED_VALUE };
