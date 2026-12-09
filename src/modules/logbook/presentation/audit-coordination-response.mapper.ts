import type { AuditCoordinationOperation } from '../domain/audit-coordination';

export function toCoordinationResponse(operation: AuditCoordinationOperation): Record<string, unknown> {
  return {
    idOperacion: operation.idOperacion,
    claveIdempotencia: operation.idempotencyKey,
    estadoAuditoria: operation.state,
    estadoCambio: operation.changeState,
    fechaCreacion: operation.createdAt.toISOString(),
    fechaActualizacion: operation.updatedAt.toISOString(),
    fechaExpiracion: operation.expirationAt.toISOString(),
    ...(operation.auditEventId === undefined ? {} : { idBitacora: operation.auditEventId }),
    ...(operation.requiresIncident ? { requiereIncidente: true } : {}),
    historialTransiciones: operation.transitions.map(transition => ({
      estadoAnterior: transition.from,
      estadoNuevo: transition.to,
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
