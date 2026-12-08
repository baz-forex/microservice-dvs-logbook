import { Types } from 'mongoose';
import { PORTAL_DIVISAS_LOGBOOK_PREFIX } from './response';

export const CORPORATE_UNAUTHORIZED_CODE = `401.${PORTAL_DIVISAS_LOGBOOK_PREFIX}.401401`;
export const CORPORATE_UNAUTHORIZED_MESSAGE = 'No estás autorizado, favor de validar.';
export const CORPORATE_UNAUTHORIZED_INFO =
  `https://baz-developer.bancoazteca.com.mx/info#${CORPORATE_UNAUTHORIZED_CODE}`;

export interface CorporateUnauthorizedResponse {
  codigo: typeof CORPORATE_UNAUTHORIZED_CODE;
  mensaje: typeof CORPORATE_UNAUTHORIZED_MESSAGE;
  folio: string;
  info: typeof CORPORATE_UNAUTHORIZED_INFO;
  detalle: string[];
}

const sensitiveDetailPattern =
  /(password|token|secret|credential|authorization|cookie|private.?key|public.?key|symmetric.?key|hmac)/i;
const fallbackDetails = ['Acceso denegado.'];

export function sanitizePublicDetails(
  details: unknown,
  fallback: readonly string[] = fallbackDetails
): string[] {
  const values = Array.isArray(details) ? details : typeof details === 'string' ? [details] : [];
  const safe = values
    .filter((value): value is string => typeof value === 'string')
    .map(value => value.replace(/[\r\n]/g, ' ').trim())
    .filter(value =>
      value.length > 0 &&
      value.length <= 250 &&
      !sensitiveDetailPattern.test(value)
    )
    .slice(0, 10);

  return safe.length > 0 ? safe : [...fallback];
}

export function parseCorporateUnauthorizedError(details: unknown): CorporateUnauthorizedResponse {
  return {
    codigo: CORPORATE_UNAUTHORIZED_CODE,
    mensaje: CORPORATE_UNAUTHORIZED_MESSAGE,
    folio: new Types.ObjectId().toString(),
    info: CORPORATE_UNAUTHORIZED_INFO,
    detalle: sanitizePublicDetails(details)
  };
}
