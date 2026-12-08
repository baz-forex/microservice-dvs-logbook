# Spec Delta

## ADDED Requirements

### Requirement: Conservar la superficie legacy durante la coordinación

El sistema SHALL agregar la coordinación sin retirar ni cambiar el comportamiento contractual de las consultas legacy ni del registro simple de eventos.

#### Scenario: Consulta legacy durante la coordinación
- **WHEN** un consumidor autorizado invoca `POST /api/bitacora` o `GET /api/bitacora/:idBitacora`
- **THEN** el sistema conserva método, casing, filtros, orden, envelope, status y reglas de paridad Java/Bruno vigentes

#### Scenario: Registro simple repetido
- **WHEN** un consumidor autorizado repite `POST /interno/eventos-de-auditoria` con una clave ya registrada
- **THEN** el sistema conserva el `409` histórico y no lo interpreta como repetición compatible de una transición coordinada

### Requirement: Mantener el ownership de persistencia

El sistema SHALL mantener el evento histórico en la base `MonitoreoClientes`,
colección `bitacoraPortalDivisas`, y la coordinación en su colección
`operacionesAuditoria`, sin permitir acceso directo del consumidor a MongoDB o
DocumentDB.

#### Scenario: Consumidor usa el contrato interno
- **WHEN** un consumidor necesita reservar, confirmar, cancelar, consultar o reconciliar
- **THEN** usa las rutas autorizadas de Bitácora y no consulta ni escribe las colecciones centrales directamente

#### Scenario: Solicitud de colección ajena
- **WHEN** una operación intenta leer o escribir una colección fuera del ownership de Logbook
- **THEN** el sistema rechaza el acceso o lo deriva por un adaptador/ACL aprobado sin mezclar modelos de bounded contexts

### Requirement: Aplicar política de auditoría sin bypass

El sistema SHALL distinguir `AUDITORIA_OBLIGATORIA`, `AUDITORIA_DEGRADABLE` y `SIN_AUDITORIA`, sin permitir éxito definitivo de una operación obligatoria mientras la auditoría permanezca incierta.

#### Scenario: Auditoría obligatoria no confirmada
- **WHEN** una operación declarada `AUDITORIA_OBLIGATORIA` termina en timeout, indisponibilidad o `REQUIERE_RECONCILIACION`
- **THEN** el consumidor no responde éxito definitivo del cambio y conserva la evidencia para reconciliar

#### Scenario: Auditoría degradable
- **WHEN** una operación declarada `AUDITORIA_DEGRADABLE` no puede confirmar la auditoría
- **THEN** aplica la degradación aprobada con alerta y trazabilidad, sin omitir autorización ni ocultar el fallo

### Requirement: Mantener gates de cutover y rollback

El sistema SHALL conservar la coexistencia con Java y una ruta de rollback hasta aprobar seguridad, datos, pruebas, observabilidad y operación.

#### Scenario: Gate de cutover incumplido
- **WHEN** una prueba contractual, de seguridad, duplicidad, PII, latencia o disponibilidad queda fuera del umbral aprobado
- **THEN** se deshabilita la coordinación nueva o se devuelve el tráfico al owner aprobado sin borrar ni transformar documentos
