import dotenv from 'dotenv';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { equalForParity } from '../../src/common/normalizer';

dotenv.config();

const javaEnvironment = loadJavaEnvironment();
const javaUrl = process.env.JAVA_BASE_URL
  || javaEnvironment.JAVA_BASE_URL
  || 'http://localhost:8080/ApiPortalDivisas';
const nestUrl = process.env.NEST_BASE_URL;
const javaRoute = process.env.JAVA_PARITY_LOGBOOK_ROUTE || '/api/bitacora';
const nestRoute = process.env.PARITY_LOGBOOK_ROUTE || '/api/bitacora';
const idCorrelacion = 'synthetic-logbook-parity-correlation';
const approvedDifferenceNames = new Set(['correlation-presence', 'logbook-envelope']);

interface ParityResponse {
  readonly status: number;
  readonly body: unknown;
  readonly latencyMs: number;
  readonly correlationPresent: boolean;
}

async function main(): Promise<void> {
  const nestToken = process.env.PARITY_TOKEN;
  const javaToken = process.env.JAVA_PARITY_TOKEN || javaEnvironment.PARITY_TOKEN;
  const accessId = process.env.PARITY_ACCESS_ID;
  const idConsumidor = process.env.PARITY_CONSUMER_ID;
  if (!nestUrl || !javaToken || !nestToken || !accessId || !idConsumidor) {
    console.log('Logbook parity harness not executed: service URLs and temporary parity credentials are required.');
    return;
  }

  const requestBody = {
    idModulo: process.env.PARITY_LOGBOOK_MODULE || 'TEF/DIVISAS',
    fechaInicio: process.env.PARITY_LOGBOOK_START || '2099-01-01',
    fechaFin: process.env.PARITY_LOGBOOK_END || '2099-01-02',
    idUsuario: process.env.PARITY_LOGBOOK_USER || 'synthetic-parity-user'
  };
  const baseHeaders = {
    'content-type': 'application/json',
    'user-agent': process.env.PARITY_USER_AGENT || 'logbook-parity-verification/1.0',
    'x-id-consumidor': idConsumidor,
    'x-id-correlacion': idCorrelacion,
    'x-id-solicitud': idCorrelacion,
    'x-id-traza': idCorrelacion
  };
  const nestHeaders = createAuthHeaders(
    baseHeaders,
    nestToken,
    process.env.PROXY_HEADER_NAME || process.env.PROXY_TOKEN_HEADER || 'token',
    process.env.SECURITY_HEADER_NAME || process.env.PROXY_ACCESS_HEADER || 'x-id-acceso',
    accessId
  );
  const javaHeaders = createAuthHeaders(
    {
      ...baseHeaders,
      'user-agent': process.env.JAVA_PARITY_USER_AGENT || jwtUserAgent(javaToken)
    },
    javaToken,
    'token',
    'x-id-acceso',
    accessId
  );

  const [java, nest] = await Promise.all([
    request(`${javaUrl}${javaRoute}`, javaHeaders, requestBody),
    request(`${nestUrl}${nestRoute}`, nestHeaders, requestBody)
  ]);
  const differences = classifyDifferences(java, nest);
  const acceptedDifferences = parseApprovedDifferences(process.env.PARITY_APPROVED_DIFFERENCES);
  const blockingDifferences = differences.filter(difference => !acceptedDifferences.has(difference));
  console.log(JSON.stringify({
    routes: { java: javaRoute, nest: nestRoute },
    request: requestBody,
    java: summarize(java),
    nest: summarize(nest),
    differences,
    acceptedDifferences: differences.filter(difference => acceptedDifferences.has(difference)),
    blockingDifferences
  }));
  if (blockingDifferences.length > 0) process.exitCode = 1;
}

function loadJavaEnvironment(): Record<string, string> {
  const path = process.env.JAVA_ENV_FILE || '../api-portal-divisas/.env';
  try {
    return dotenv.parse(readFileSync(path));
  } catch {
    return {};
  }
}

function createAuthHeaders(
  baseHeaders: Record<string, string>,
  token: string,
  tokenHeader: string,
  accessHeader: string,
  accessId: string
): Record<string, string> {
  return {
    ...baseHeaders,
    authorization: `Bearer ${token}`,
    [tokenHeader]: token,
    [accessHeader]: accessId
  };
}

function jwtUserAgent(token: string): string {
  try {
    const payload = JSON.parse(
      Buffer.from(token.split('.')[1] || '', 'base64url').toString('utf8')
    ) as { readonly ['User-Agent']?: unknown };
    return typeof payload['User-Agent'] === 'string' && payload['User-Agent'].length > 0
      ? payload['User-Agent']
      : 'logbook-parity-verification/1.0';
  } catch {
    return 'logbook-parity-verification/1.0';
  }
}

function parseApprovedDifferences(value: string | undefined): Set<string> {
  return new Set(
    (value || '')
      .split(',')
      .map(item => item.trim())
      .filter(item => approvedDifferenceNames.has(item))
  );
}

async function request(
  url: string,
  headers: Record<string, string>,
  body: Record<string, string>
): Promise<ParityResponse> {
  const started = performance.now();
  const response = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body)
  });
  let responseBody: unknown;
  try {
    responseBody = await response.json();
  } catch {
    responseBody = undefined;
  }
  return {
    status: response.status,
    body: responseBody,
    latencyMs: Number((performance.now() - started).toFixed(2)),
    correlationPresent: response.headers.has('x-id-correlacion')
      || response.headers.has('x-id-solicitud')
  };
}

function classifyDifferences(left: ParityResponse, right: ParityResponse): string[] {
  const differences: string[] = [];
  if (left.status !== right.status) differences.push('status');
  if (!equalForParity(left.body, right.body)) {
    if (equalForParity(normalizeLogbookEnvelope(left.body), normalizeLogbookEnvelope(right.body))) {
      differences.push('logbook-envelope');
    } else {
      differences.push('envelope-or-result');
    }
  }
  if (resultIds(left.body).join('|') !== resultIds(right.body).join('|')) {
    differences.push('result-order');
  }
  if (left.correlationPresent !== right.correlationPresent) differences.push('correlation-presence');

  const threshold = Number(process.env.PARITY_MAX_LATENCY_DELTA_MS || '');
  if (Number.isFinite(threshold) && threshold > 0
    && Math.abs(left.latencyMs - right.latencyMs) > threshold) {
    differences.push('latency-threshold');
  }
  return differences;
}

function resultIds(body: unknown): string[] {
  if (!body || typeof body !== 'object') return [];
  const result = (body as { resultado?: unknown }).resultado;
  if (!Array.isArray(result)) return [];
  return result.map(item => {
    if (!item || typeof item !== 'object') return JSON.stringify(item);
    const record = item as Record<string, unknown>;
    return String(record.id ?? record.idBitacora ?? JSON.stringify(item));
  });
}

function normalizeLogbookEnvelope(body: unknown): unknown {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return body;
  const record = { ...(body as Record<string, unknown>) };
  delete record.codigo;
  delete record.info;
  if (record.detalle === undefined && Array.isArray(record.detalles)) {
    record.detalle = record.detalles;
  }
  delete record.detalles;
  return record;
}

function summarize(response: ParityResponse): Record<string, unknown> {
  return {
    status: response.status,
    latencyMs: response.latencyMs,
    correlationPresent: response.correlationPresent,
    bodyShape: bodyShape(response.body),
    bodyFingerprint: createHash('sha256')
      .update(JSON.stringify(response.body))
      .digest('hex')
  };
}

function bodyShape(body: unknown): Record<string, unknown> {
  if (!body || typeof body !== 'object') return { type: typeof body };
  const record = body as Record<string, unknown>;
  const details = Array.isArray(record.detalle)
    ? record.detalle
    : record.detalles;
  return {
    keys: Object.keys(record).sort(),
    codigo: typeof record.codigo === 'string' ? record.codigo : undefined,
    resultCount: Array.isArray(record.resultado) ? record.resultado.length : undefined,
    detailCount: Array.isArray(details) ? details.length : undefined
  };
}

void main();
