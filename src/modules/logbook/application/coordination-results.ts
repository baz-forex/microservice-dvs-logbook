import type {
  AuditCoordinationOperation,
  AuditCoordinationState,
  AuditChangeState,
  ReconciliationResult
} from '../domain/audit-coordination';

export interface CoordinationOperationResult {
  readonly operation: AuditCoordinationOperation;
  readonly created?: boolean;
  readonly changed?: boolean;
  readonly eventCreated?: boolean;
}

export interface CoordinationSummary {
  readonly idOperacion: string;
  readonly claveIdempotencia: string;
  readonly estadoAuditoria: AuditCoordinationState;
  readonly estadoCambio: AuditChangeState;
  readonly fechaCreacion: string;
  readonly fechaActualizacion: string;
  readonly fechaExpiracion: string;
  readonly idBitacora?: string;
  readonly requiereIncidente?: boolean;
  readonly resultadoReconciliacion?: ReconciliationResult;
}
