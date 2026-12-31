# logbook-audit-coordination Specification

## Purpose

Permite que un consumidor autorizado reserve, confirme, cancele y reconcilie
una auditoría síncrona sin acceder directamente a la persistencia de Bitácora.
La coordinación conserva estado, idempotencia, evidencia e historial suficientes
para resolver timeouts sin duplicar eventos históricos.

## Requirements

### Requirement: Cumplir las reglas de código y artefactos

La implementación SHALL cumplir `AGENTS.md`, apartado `6. Reglas de código y
artefactos`: Clean Code, identificadores de código en inglés, revisión de
fixtures Java/Bruno antes de cambiar validación o errores, conservación del
envelope `Portal-Divisas`, ausencia de edición manual de `dist/` y
`dist-tools/`, y ausencia de dual-write, backfill, cambios de esquema, índices,
validadores productivos o cutover sin aprobación explícita.

#### Scenario: Código y contrato revisados
- **WHEN** se implementa una ruta, caso de uso, puerto, mapper o adaptador de coordinación
- **THEN** se mantienen nombres de código en inglés, la separación de capas y los nombres contractuales legacy sólo en sus fronteras explícitas, con evidencia de revisión Java/Bruno cuando se modifican validación o errores

#### Scenario: Assessment sin cambios no autorizados
- **WHEN** el cambio se encuentra en assessment o antes de aprobar sus gates
- **THEN** no se editan salidas generadas ni se ejecutan dual-write, backfill, cambios productivos de esquema, índices, validadores o cutover

### Requirement: Preparar una auditoría coordinada

El sistema SHALL aceptar una operación válida y crear o recuperar una reserva `PENDIENTE` identificada por consumidor y clave de idempotencia.

#### Scenario: Nueva reserva
- **WHEN** un consumidor autorizado envía `idOperacion`, `claveIdempotencia`, `idModulo`, `idUsuario`, `tipoAccion` y `descripcionAccion` válidos
- **THEN** el sistema responde `201` con la operación `PENDIENTE`, `CAMBIO_PENDIENTE` y `fechaExpiracion`, conservando la transición `INICIADA -> PENDIENTE`

#### Scenario: Repetición compatible de preparación
- **WHEN** el mismo consumidor repite la preparación con la misma clave y huella de operación
- **THEN** el sistema responde `200` con el estado existente y no crea otra operación, transición ni evento histórico

#### Scenario: Preparación con campos de identidad no confiables
- **WHEN** el body contiene `idConsumidor` o carece de un campo obligatorio
- **THEN** el sistema responde `400` y no crea ni modifica una operación

### Requirement: Aplicar idempotencia y huella de operación

El sistema SHALL tratar `idConsumidor + claveIdempotencia` como único y SHALL comparar una huella SHA-256 canónica para distinguir repeticiones de conflictos.

#### Scenario: Misma clave con contenido distinto
- **WHEN** una solicitud reutiliza la clave del mismo consumidor con una huella diferente
- **THEN** el sistema responde `409` con `IDEMPOTENCY_CONFLICT` y no modifica la operación ni el evento histórico

#### Scenario: Misma clave en consumidores distintos
- **WHEN** dos consumidores autorizados usan el mismo valor de `claveIdempotencia`
- **THEN** el sistema trata las operaciones como independientes

#### Scenario: Clave ausente o inválida
- **WHEN** una solicitud no contiene una clave no vacía dentro de los límites contractuales
- **THEN** el sistema responde `400` sin generar una clave ni persistir datos

### Requirement: Confirmar un cambio aplicado

El sistema SHALL permitir `PENDIENTE -> CONFIRMADA` únicamente con evidencia de cambio efectivo y SHALL crear un solo evento histórico final.

#### Scenario: Confirmación exitosa
- **WHEN** el consumidor autorizado envía la operación pendiente con motivo `CAMBIO_APLICADO`
- **THEN** el sistema responde `200` con `CONFIRMADA`, `CAMBIO_CONFIRMADO` e `idBitacora`, y persiste exactamente un evento en `bitacoraPortalDivisas`

#### Scenario: Confirmación repetida
- **WHEN** se repite una confirmación compatible de una operación ya confirmada
- **THEN** el sistema responde `200` con el mismo estado e `idBitacora`, sin crear otro evento ni transición duplicada

#### Scenario: Confirmación sin cambio efectivo
- **WHEN** el consumidor no tiene evidencia de que el cambio de negocio se aplicó
- **THEN** el sistema no confirma la operación y responde un conflicto de transición seguro

### Requirement: Cancelar una reserva sin cambio

El sistema SHALL permitir `PENDIENTE -> CANCELADA` sólo cuando no hubo cambio efectivo y SHALL conservar la operación sin crear un evento histórico.

#### Scenario: Cancelación válida
- **WHEN** el consumidor autorizado envía `CAMBIO_NO_APLICADO`, `DUPLICADO_SIN_CAMBIO` o `VALIDACION_NEGOCIO` para una operación pendiente
- **THEN** el sistema responde `200` con `CANCELADA` y `CAMBIO_CANCELADO`, agrega la transición y no escribe en la colección histórica

#### Scenario: Cancelación repetida
- **WHEN** se repite una cancelación compatible de una operación cancelada
- **THEN** el sistema responde `200` con `CANCELADA` sin borrar la operación ni agregar una transición duplicada

#### Scenario: Cancelación incompatible
- **WHEN** se intenta cancelar una operación `CONFIRMADA` o una reserva expirada mediante la transición normal
- **THEN** el sistema responde `409` o `410` según el estado y conserva la evidencia existente

### Requirement: Consultar el estado de una operación

El sistema SHALL devolver el estado de una operación sólo dentro del ámbito del consumidor autenticado, sin aceptar body en la consulta.

#### Scenario: Operación existente
- **WHEN** un consumidor autorizado consulta su `claveIdempotencia`
- **THEN** el sistema responde `200` con estado, `estadoCambio`, fechas y resumen de `historialTransiciones`

#### Scenario: Operación inexistente o de otro consumidor
- **WHEN** la clave no pertenece al consumidor autenticado
- **THEN** el sistema responde `404` sin revelar si existe una operación para otro consumidor

#### Scenario: Operación expirada
- **WHEN** la reserva superó su fecha de expiración y se consulta por su clave
- **THEN** el sistema responde `200` con `EXPIRADA` y permite usar el resultado para reconciliación

### Requirement: Reconciliar un resultado incierto

El sistema SHALL aceptar `APLICADO`, `NO_APLICADO`, `DESCONOCIDO` e `INCONSISTENTE` y SHALL aplicar un mapeo determinista sin borrar evidencia histórica.

#### Scenario: Reconciliación aplicada
- **WHEN** el consumidor demuestra que el cambio fue aplicado
- **THEN** el sistema transiciona a `CONFIRMADA`, crea el evento si aún no existe y no duplica un evento confirmado existente

#### Scenario: Reconciliación no aplicada
- **WHEN** el consumidor demuestra que no hubo cambio efectivo y la transición sigue siendo válida
- **THEN** el sistema transiciona a `CANCELADA` sin crear un evento histórico

#### Scenario: Resultado desconocido
- **WHEN** el consumidor no puede determinar si aplicó el cambio
- **THEN** el sistema conserva `REQUIERE_RECONCILIACION`, agrega evidencia mínima y no confirma ni cancela por inferencia

#### Scenario: Resultado inconsistente
- **WHEN** el estado central contradice el dato real del consumidor
- **THEN** el sistema conserva la evidencia, transiciona a `INCONSISTENTE`, marca `requiereIncidente` y no modifica un evento histórico confirmado

### Requirement: Respetar la máquina de estados

El sistema SHALL persistir sólo transiciones permitidas y SHALL conservar cada transición con estados, motivo, fecha UTC y correlación cuando aplique.

#### Scenario: Transición normal válida
- **WHEN** una operación sigue `PENDIENTE -> CONFIRMADA`, `CANCELADA` o `EXPIRADA`
- **THEN** el sistema agrega una entrada append-only a `historialTransiciones` y actualiza `fechaActualizacion`

#### Scenario: Transición no permitida
- **WHEN** una solicitud intenta saltar un estado o regresar de un estado terminal sin reconciliación
- **THEN** el sistema responde `409` con `STATE_TRANSITION_CONFLICT` y no altera la operación

#### Scenario: Expiración lógica
- **WHEN** una reserva pendiente alcanza su fecha de expiración
- **THEN** el sistema la cambia atómicamente a `EXPIRADA`, agrega historial y conserva la evidencia sin eliminarla ni aplicar TTL

### Requirement: Separar coordinación y evento histórico

El sistema SHALL guardar la coordinación en la base `MonitoreoClientes`, colección `operacionesAuditoria`, y los eventos finales en la colección `bitacoraPortalDivisas`.

#### Scenario: Reserva pendiente
- **WHEN** una preparación es aceptada
- **THEN** se persiste el estado de coordinación con `idOperacion`, `idConsumidor`, `claveIdempotencia`, `huellaOperacion`, datos contractuales, fechas y estados, sin crear un evento histórico

#### Scenario: Evento final confirmado
- **WHEN** una confirmación o reconciliación aplicada cierra la operación
- **THEN** se vincula un único `idBitacora` y se conserva la compatibilidad de los campos históricos sin compartir modelos entre ambas colecciones

#### Scenario: Separación de estados
- **WHEN** una operación cambia entre `PENDIENTE`, `CONFIRMADA`, `CANCELADA`, `EXPIRADA` o reconciliación
- **THEN** `estadoAuditoria`, `estadoCambio` e `historialTransiciones` permanecen en `MonitoreoClientes.operacionesAuditoria` y no se escriben en `bitacoraPortalDivisas`

### Requirement: Mantener el contrato de errores y envelope

El sistema SHALL usar el envelope `Portal-Divisas-Configuraciones-Bitacora` y los códigos públicos definidos para validación, autenticación, autorización, ausencia, conflicto, expiración e indisponibilidad.

#### Scenario: Payload inválido
- **WHEN** el body contiene propiedades extra, formato inválido, límites excedidos o un motivo no permitido
- **THEN** el sistema responde `400` con `VALIDATION_ERROR`, `codigo`, `mensaje` y `folio` obligatorios, sin exponer el payload

#### Scenario: Dependencia o resultado incierto
- **WHEN** la persistencia no está disponible o un timeout impide conocer el resultado
- **THEN** el sistema responde `503` con `AUDIT_SERVICE_UNAVAILABLE` o `AUDIT_RESULT_UNKNOWN`, sin interpretar el timeout como éxito

#### Scenario: Conflicto de estado
- **WHEN** la operación no admite la transición solicitada
- **THEN** el sistema responde `409` con `STATE_TRANSITION_CONFLICT` y detalles públicos seguros

### Requirement: Proteger evidencia y observabilidad

El sistema SHALL limitar snapshots a evidencia mínima permitida y SHALL excluir secretos, credenciales, headers, PII innecesaria y documentos completos de respuestas y telemetría.

#### Scenario: Evidencia no permitida
- **WHEN** `datosAnteriores`, `datosActuales` o `datosVerificados` contiene operadores NoSQL, claves prohibidas, profundidad o tamaño fuera de límites
- **THEN** el sistema responde `400` y no persiste el documento

#### Scenario: Registro operativo
- **WHEN** se registra una operación de coordinación, timeout o reconciliación
- **THEN** la telemetría conserva sólo los metadatos derivados de `x-id-traza`, `x-id-solicitud` e `idCorrelacion`, operación, estado, status, latencia, tamaño y códigos seguros

### Requirement: No habilitar coordinación antes de los gates

El sistema SHALL mantener las rutas nuevas fuera del tráfico productivo hasta aprobar seguridad, persistencia, pruebas de idempotencia, datos, rollback y cutover.

#### Scenario: Gate incompleto
- **WHEN** falta la aprobación de un gate requerido para habilitar el contrato de coordinación
- **THEN** las rutas nuevas no aceptan tráfico productivo y el endpoint simple continúa disponible sin cambios
