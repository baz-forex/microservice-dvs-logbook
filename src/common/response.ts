import { randomUUID } from 'node:crypto';
import type { ErrorCode } from './errors';

export const PORTAL_DIVISAS_LOGBOOK_PREFIX = 'Portal-Divisas-Configuraciones-Bitacora';

const messages: Record<string, string> = {
  OK: 'Operación exitosa.',
  SIN_RESULTADOS: 'No existe información.',
  PETICION_INCORRECTA: 'Petición no válida.',
  CONFLICTO: 'El evento ya fue registrado.',
  RESERVA_EXPIRADA: 'La reserva de auditoría expiró.',
  SERVICIO_NO_DISPONIBLE: 'Servicio no disponible.',
  ERROR_INTERNO: 'Ocurrio un error al procesar la peticion.',
  NO_AUTORIZADO: 'Acceso denegado.',
  NO_PERMITIDO: 'Acceso denegado.'
};

export interface ApiResponse<T = unknown> {
  codigo?: string;
  mensaje: string;
  folio: string;
  info?: string;
  detalle?: string[];
  resultado?: T;
}

export function response<T>(code: 'OK', result?: T, details?: string[], folio?: string): ApiResponse<T>;
export function response<T>(code: ErrorCode, result?: T, details?: string[], folio?: string): ApiResponse<T> & {
  codigo: string;
  info: string;
  detalle?: string[];
};
export function response<T>(
  code: 'OK' | ErrorCode,
  result?: T,
  details?: string[],
  folio: string = randomUUID()
): ApiResponse<T> {
  const status = code === 'OK' ? 200
    : code === 'NO_AUTORIZADO' ? 401
      : code === 'NO_PERMITIDO' ? 403
        : code === 'PETICION_INCORRECTA' ? 400
          : code === 'SIN_RESULTADOS' ? 404
              : code === 'CONFLICTO' ? 409
                : code === 'RESERVA_EXPIRADA' ? 410
                  : code === 'SERVICIO_NO_DISPONIBLE' ? 503
                : 500;
  const output: ApiResponse<T> = {
    mensaje: messages[code] ?? 'Error no especificado.',
    folio
  };
  if (code !== 'OK') {
    const contractCode = `${status}.${PORTAL_DIVISAS_LOGBOOK_PREFIX}.${status}${status}`;
    output.codigo = contractCode;
    output.info = `https://baz-developer.bancoazteca.com.mx/info#${contractCode}`;
  }
  if (details?.length) output.detalle = details;
  if (result !== undefined) output.resultado = result;
  return output;
}
