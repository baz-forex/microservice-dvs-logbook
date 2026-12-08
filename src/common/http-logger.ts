import type { Request, Response } from 'express';
import type { FilterRequest, FilterResponse } from 'express-winston';

const REDACTED_VALUE = '[REDACTED]';
const sensitiveKeyPattern = /authorization|token|password|secret|credential|private.?key|hmac|passphrase|x-id-acceso|x-id-consumidor|x-id-correlacion|x-id-solicitud|x-id-traza|consumer.?id|id.?consumidor|id.?correlacion|id.?solicitud|id.?traza|api.?key|account|card|cvv|clabe|iban|balance|amount|monto|saldo|financial|email|phone|telephone|address|ssn|curp|rfc|^id$|idusuario|nombre|apellido|claveidempotencia|codigoDivisa|idTipoOperacion|limites|resultado|detalles|descripcion|description|previous.?state|current.?state|datosAnteriores|datosActuales/i;

export function sanitizeForLogging(value: unknown, key?: string): unknown {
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
  return sanitizeForLogging(request[propertyName], propertyName);
}

function responseFilter(response: FilterResponse, propertyName: string): unknown {
  return sanitizeForLogging(response[propertyName], propertyName);
}

export function createLoggerHttpConfig<T extends Record<string, unknown>>(
  baseConfig: T,
): T & {
  requestFilter: typeof requestFilter;
  responseFilter: typeof responseFilter;
  headerBlacklist: string[];
  dynamicMeta: (request: Request, response: Response) => { res: { headers: unknown; body: unknown } };
} {
  return {
    ...baseConfig,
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
    dynamicMeta: (_request: Request, response: Response) => ({
      res: {
        headers: sanitizeForLogging(
          response.getHeaders ? response.getHeaders() : {},
        ),
        body: sanitizeForLogging((response as Response & { body?: unknown }).body)
      }
    })
  } as T & {
    requestFilter: typeof requestFilter;
    responseFilter: typeof responseFilter;
    headerBlacklist: string[];
    dynamicMeta: (request: Request, response: Response) => { res: { headers: unknown; body: unknown } };
  };
}
