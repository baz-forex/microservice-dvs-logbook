import { createHash } from 'node:crypto';
import type { AuditDocument } from './audit-event';

export interface OperationFingerprintInput {
  readonly idOperacion: string;
  readonly idModulo: string;
  readonly idUsuario: string;
  readonly tipoAccion: string;
  readonly descripcionAccion: string;
  readonly datosAnteriores?: AuditDocument;
  readonly datosActuales?: AuditDocument;
}

export function normalizeOperationFingerprintInput(
  input: OperationFingerprintInput
): Readonly<Record<string, unknown>> {
  return normalizeValue({
    idOperacion: input.idOperacion,
    idModulo: input.idModulo,
    idUsuario: input.idUsuario,
    tipoAccion: input.tipoAccion,
    descripcionAccion: input.descripcionAccion,
    ...(input.datosAnteriores === undefined ? {} : { datosAnteriores: input.datosAnteriores }),
    ...(input.datosActuales === undefined ? {} : { datosActuales: input.datosActuales })
  }) as Readonly<Record<string, unknown>>;
}

export function canonicalizeOperation(input: OperationFingerprintInput): string {
  return JSON.stringify(normalizeOperationFingerprintInput(input));
}

export function calculateOperationFingerprint(input: OperationFingerprintInput): string {
  return createHash('sha256')
    .update(canonicalizeOperation(input), 'utf8')
    .digest('hex');
}

function normalizeValue(value: unknown): unknown {
  if (typeof value === 'string') return value.trim().normalize('NFC');
  if (typeof value === 'number') return Object.is(value, -0) ? 0 : value;
  if (Array.isArray(value)) return value.map(normalizeValue);
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    return Object.fromEntries(
      Object.keys(record)
        .sort((left, right) => left.localeCompare(right))
        .map(key => [key, normalizeValue(record[key])])
    );
  }
  return value;
}
