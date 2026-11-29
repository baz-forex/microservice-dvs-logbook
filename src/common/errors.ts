export type ErrorCode =
  | 'NO_AUTORIZADO'
  | 'NO_PERMITIDO'
  | 'PETICION_INCORRECTA'
  | 'SIN_RESULTADOS'
  | 'CONFLICTO'
  | 'SERVICIO_NO_DISPONIBLE'
  | 'ERROR_INTERNO';

export class CatalogsError extends Error {
  public readonly status: number;
  public readonly code: ErrorCode;
  public readonly details?: string[];

  constructor(status: number, code: ErrorCode, message: string, details?: string[]) {
    super(message);
    this.name = 'CatalogsError';
    this.status = status;
    this.code = code;
    if (details) this.details = details;
  }
}

export const noResults = () => new CatalogsError(404, 'SIN_RESULTADOS', 'No existe información.', ['No existe informacion.']);
export const badRequest = (details: string[]) => new CatalogsError(400, 'PETICION_INCORRECTA', 'Petición no válida.', details);
export const internalError = (details: string[]) => new CatalogsError(500, 'ERROR_INTERNO', 'Ocurrio un error al procesar la peticion.', details);
