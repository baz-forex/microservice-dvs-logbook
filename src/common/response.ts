import { randomUUID } from 'node:crypto';
import type { ErrorCode } from './errors';

const messages: Record<string, string> = {
  OK: 'Operación exitosa.',
  SIN_RESULTADOS: 'No existe información.',
  PETICION_INCORRECTA: 'Petición no válida.',
  CONFLICTO: 'El evento ya fue registrado.',
  SERVICIO_NO_DISPONIBLE: 'Servicio no disponible.',
  ERROR_INTERNO: 'Ocurrio un error al procesar la peticion.',
  NO_AUTORIZADO: 'Acceso denegado.',
  NO_PERMITIDO: 'Acceso denegado.'
};

export interface ApiResponse<T = unknown> {
  codigo: string;
  mensaje: string;
  folio: string;
  info?: string;
  detalles?: string[];
  resultado?: T;
}

export function response<T>(code: 'OK' | ErrorCode, result?: T, details?: string[], folio: string = randomUUID()): ApiResponse<T> {
  const status = code === 'OK' ? 200
    : code === 'NO_AUTORIZADO' ? 401
      : code === 'NO_PERMITIDO' ? 403
        : code === 'PETICION_INCORRECTA' ? 400
          : code === 'SIN_RESULTADOS' ? 404
            : code === 'CONFLICTO' ? 409
              : code === 'SERVICIO_NO_DISPONIBLE' ? 503
                : 500;
  const output: ApiResponse<T> = {
    codigo: `${status}.Portal-Divisas.${status}`,
    mensaje: messages[code] ?? 'Error no especificado.',
    folio
  };
  if (code !== 'OK') output.info = `https://baz-developer.bancoazteca.com.mx/info#${status}.Portal-Divisas.${status}`;
  if (details?.length) output.detalles = details;
  if (result !== undefined) output.resultado = result;
  return output;
}
