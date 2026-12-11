import type { Request, Response } from 'express';
import type { FilterRequest, FilterResponse } from 'express-winston';
import { REDACTED_VALUE } from './log-sanitizer';

const sensitiveKeyPattern = /authorization|token|password|secret|credential|private.?key|hmac|passphrase|x-id-acceso|x-id-consumidor|x-id-correlacion|x-id-solicitud|x-id-traza|consumer.?id|id.?consumidor|id.?correlacion|id.?solicitud|id.?traza|api.?key|account|card|cvv|clabe|iban|balance|amount|monto|saldo|financial|email|phone|telephone|address|ssn|curp|rfc|^id$|idusuario|nombre|apellido|claveidempotencia|codigoDivisa|idTipoOperacion|limites|resultado|detalles|descripcion|description|previous.?state|current.?state|datosAnteriores|datosActuales/i;
const sensitiveContainerPattern = /^(authorization|headers?|body|query|cookies?|set-cookie|rawHeaders?)$/i;

export function sanitizeForLogging(value: unknown, key?: string): unknown {
  if (key && sensitiveContainerPattern.test(key)) return REDACTED_VALUE;
  if (key && sensitiveKeyPattern.test(key)) return REDACTED_VALUE;
  if (Array.isArray(value)) return value.map(item => sanitizeForLogging(item));
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([entryKey, entryValue]) => [
        entryKey,
        sanitizeForLogging(entryValue, entryKey)
      ])
    );
  }
  return value;
}

function requestFilter(request: FilterRequest, propertyName: string): unknown {
  if (/^(headers?|body|query)$/iu.test(propertyName)) return REDACTED_VALUE;
  if (/^(url|originalUrl)$/iu.test(propertyName)) {
    return normalizeUrl(request[propertyName]);
  }
  return sanitizeForLogging(request[propertyName], propertyName);
}

function responseFilter(response: FilterResponse, propertyName: string): unknown {
  if (/^(headers?|body)$/iu.test(propertyName)) return REDACTED_VALUE;
  return sanitizeForLogging(response[propertyName], propertyName);
}

export function createLoggerHttpConfig<T extends Record<string, unknown>>(
  baseConfig: T,
): T & {
  requestFilter: typeof requestFilter;
  responseFilter: typeof responseFilter;
  headerBlacklist: string[];
  dynamicMeta: (request: Request, response: Response) => { meta: { idCorrelacion?: string } };
} {
  return {
    ...baseConfig,
    requestWhitelist: ['method', 'originalUrl'],
    responseWhitelist: ['statusCode'],
    msg: 'HTTP {{res.statusCode}} {{req.method}} {{res.responseTime}}ms',
    requestFilter,
    responseFilter,
    headerBlacklist: [
      'authorization',
      'token',
      'x-id-acceso',
      'x-id-consumidor',
      'x-id-correlacion',
      'x-id-solicitud',
      'x-id-traza',
      'consumerid',
      'x-api-key',
      'cookie',
      'set-cookie'
    ],
    dynamicMeta: (request: Request, _response: Response) => ({
      meta: {
        ...(request.header('x-id-correlacion')
          ? { idCorrelacion: request.header('x-id-correlacion') }
          : {})
      }
    })
  } as T & {
    requestFilter: typeof requestFilter;
    responseFilter: typeof responseFilter;
    headerBlacklist: string[];
    dynamicMeta: (request: Request, response: Response) => { meta: { idCorrelacion?: string } };
  };
}

function normalizeUrl(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  return value.split(/[?#]/u, 1)[0]?.slice(0, 512);
}
