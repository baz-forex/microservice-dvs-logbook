import type { AuditCoordinationOperation } from '../domain/audit-coordination';

export function toCoordinationResponse(operation: AuditCoordinationOperation): Record<string, unknown> {
  return {
    idOperacion: operation.idOperacion,
    claveIdempotencia: operation.idempotencyKey,
    estadoAuditoria: toContractAuditState(operation.state),
    estadoCambio: toContractChangeState(operation.changeState),
    fechaCreacion: operation.createdAt.toISOString(),
    fechaActualizacion: operation.updatedAt.toISOString(),
    fechaExpiracion: operation.expirationAt.toISOString(),
    ...(operation.auditEventId === undefined ? {} : { idBitacora: operation.auditEventId }),
    ...(operation.requiresIncident ? { requiereIncidente: true } : {}),
    historialTransiciones: operation.transitions.map(transition => ({
      estadoAnterior: toContractAuditState(transition.from),
      estadoNuevo: toContractAuditState(transition.to),
      motivo: transition.reason,
      fecha: transition.occurredAt.toISOString()
    }))
  };
}

export function toCoordinationResult(
  result: { readonly operation: AuditCoordinationOperation; readonly auditEventId?: string }
): Record<string, unknown> {
  return {
    ...toCoordinationResponse(result.operation),
    ...(result.auditEventId === undefined ? {} : { idBitacora: result.auditEventId })
  };
}

function toContractAuditState(state: AuditCoordinationOperation['state']): string {
  const values: Record<AuditCoordinationOperation['state'], string> = {
    INITIATED: 'INICIADA',
    PENDING: 'PENDIENTE',
    CONFIRMED: 'CONFIRMADA',
    CANCELLED: 'CANCELADA',
    EXPIRED: 'EXPIRADA',
    REQUIRES_RECONCILIATION: 'REQUIERE_RECONCILIACION',
    INCONSISTENT: 'INCONSISTENTE'
  };
  return values[state];
}

function toContractChangeState(state: AuditCoordinationOperation['changeState']): string {
  const values: Record<AuditCoordinationOperation['changeState'], string> = {
    CHANGE_PENDING: 'CAMBIO_PENDIENTE',
    CHANGE_CONFIRMED: 'CAMBIO_CONFIRMADO',
    CHANGE_CANCELLED: 'CAMBIO_CANCELADO'
  };
  return values[state];
}
