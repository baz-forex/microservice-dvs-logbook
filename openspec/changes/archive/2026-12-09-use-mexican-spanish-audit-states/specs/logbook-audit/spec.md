# Spec Delta

## ADDED Requirements

### Requirement: Administrar estados y motivos de coordinación en español de México

El sistema SHALL manejar y exponer en español de México los estados, motivos y resultados de reconciliación de la coordinación de auditoría, y SHALL persistir en español los estados y motivos en `operacionesAuditoria` y en cada transición del historial.

#### Scenario: Estados actuales de una operación
- **WHEN** una operación de coordinación se crea, transiciona, consulta o devuelve en una respuesta
- **THEN** `estadoAuditoria` usa únicamente `INICIADA`, `PENDIENTE`, `CONFIRMADA`, `CANCELADA`, `EXPIRADA`, `REQUIERE_RECONCILIACION` o `INCONSISTENTE`, y `estadoCambio` usa únicamente `CAMBIO_PENDIENTE`, `CAMBIO_CONFIRMADO` o `CAMBIO_CANCELADO`

#### Scenario: Persistencia de estados y motivos
- **WHEN** una operación o transición se escribe en `MonitoreoClientes.operacionesAuditoria`
- **THEN** `estadoAuditoria`, `estadoCambio`, `historialTransiciones.estadoAnterior`, `historialTransiciones.estadoNuevo` y `historialTransiciones.motivo` contienen valores en español de México y no contienen los valores ingleses anteriores

#### Scenario: Motivos de transición
- **WHEN** una operación se prepara, confirma, cancela, expira o reconcilia
- **THEN** el motivo guardado en el historial usa el vocabulario contractual en español, incluyendo `RESERVA_CREADA`, `CAMBIO_APLICADO`, `CAMBIO_NO_APLICADO`, `DUPLICADO_SIN_CAMBIO`, `VALIDACION_NEGOCIO`, `RESERVA_EXPIRADA`, `RESULTADO_DESCONOCIDO` y `RESULTADO_INCONSISTENTE`, según corresponda

#### Scenario: Resultado de reconciliación en español
- **WHEN** un consumidor envía `resultado` al endpoint de reconciliación
- **THEN** el sistema acepta únicamente `APLICADO`, `NO_APLICADO`, `DESCONOCIDO` o `INCONSISTENTE` y rechaza los valores ingleses anteriores sin aliases

#### Scenario: Lectura de registros fuera del conjunto soportado
- **WHEN** el repositorio encuentra un registro de coordinación cuyos estados o motivos no cumplen los valores soportados en español
- **THEN** el sistema no lo transforma ni lo devuelve como si fuera un registro válido
