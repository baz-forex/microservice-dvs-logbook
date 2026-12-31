# Spec Delta

## ADDED Requirements

### Requirement: Separar el payload simple del coordinado

El sistema SHALL conservar el payload compatible del registro simple y SHALL usar `descripcionAccion`, `idOperacion` y la huella de operación sólo en la coordinación nueva.

#### Scenario: Registro simple compatible
- **WHEN** un consumidor autorizado envía el payload válido del endpoint simple
- **THEN** el sistema conserva su validación, mapeo, respuesta `201` y conflicto `409` histórico

#### Scenario: Preparación coordinada
- **WHEN** un consumidor autorizado envía una preparación
- **THEN** el sistema valida `idOperacion`, `claveIdempotencia`, `idModulo`, `idUsuario`, `tipoAccion` y `descripcionAccion`, y no acepta `idConsumidor` en el body

### Requirement: Crear el evento final sólo al confirmar

El sistema SHALL crear en `MonitoreoClientes.bitacoraPortalDivisas` el evento
histórico de una operación coordinada sólo después de confirmar un cambio
efectivo y SHALL conservar los campos canónicos del evento sin exponer
metadatos de coordinación.

#### Scenario: Confirmación con evidencia
- **WHEN** una operación pendiente se confirma con `CAMBIO_APLICADO`
- **THEN** se crea un único evento con `idModulo`, `idUsuario`, `tipoAccion`, `descripcionAccion`, `idConsumidor`, `claveIdempotencia`, `idCorrelacion` y evidencia mínima permitida

#### Scenario: Cancelación sin cambio
- **WHEN** una operación pendiente se cancela porque no hubo cambio efectivo
- **THEN** no se crea evento histórico y la operación de coordinación conserva su historial

#### Scenario: Confirmación repetida
- **WHEN** una confirmación compatible se repite después de crear el evento histórico
- **THEN** se devuelve el mismo `idBitacora` sin una segunda escritura

### Requirement: Conservar la frontera de snapshots

El sistema SHALL aplicar a los datos anteriores, actuales y verificados de la coordinación los mismos límites de estructura, tamaño y seguridad del registro de auditoría.

#### Scenario: Snapshot mínimo válido
- **WHEN** una solicitud incluye documentos JSON estructurados dentro de los límites y sin operadores NoSQL
- **THEN** el sistema puede conservarlos como evidencia de la operación sin convertirlos en modelos de negocio compartidos

#### Scenario: Snapshot inseguro
- **WHEN** una solicitud incluye secretos, PII innecesaria, claves con `.` o `$`, profundidad o tamaño no permitido
- **THEN** el sistema responde `400` antes de persistir el evento o la evidencia
