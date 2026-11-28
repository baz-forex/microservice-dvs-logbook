import type { Currency, CurrencyLimit, LimitAmount } from './models';

const emptyAmount = (): LimitAmount => ({ cliente: 0, usuario: 0, clienteExtranjero: 0, usuarioExtranjero: 0 });

export function createInitialLimits(id: string, auditId: string): CurrencyLimit[] {
  return ['410', '411', '412', '413'].map(idTipoOperacion => ({
    codigoDivisa: id,
    idTipoOperacion,
    diario: emptyAmount(),
    mensual: emptyAmount(),
    activo: false,
    idBitacoraAlta: auditId
  }));
}

export function createCurrency(id: string, descripcion: string, auditId: string): Currency {
  return { id, descripcion: descripcion.toUpperCase(), activo: false, limites: createInitialLimits(id, auditId) };
}

export function validateCurrencyInput(id: unknown, descripcion?: unknown): string[] {
  const errors: string[] = [];
  if (typeof id !== 'string' || id.trim().length === 0) errors.push('id: Requerido');
  if (descripcion !== undefined && (typeof descripcion !== 'string' || descripcion.trim().length === 0)) errors.push('descripcion: Requerido no vacios');
  return errors;
}
