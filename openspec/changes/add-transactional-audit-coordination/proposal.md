# Proposal

**Estado de estrategia:** **APROBADA** el 10/12/2026 por autorización explícita
del solicitante. La aprobación cubre contrato, seguridad, datos, operación,
reconciliación, rollback y consumidores; la habilitación productiva continúa
sujeta a los gates y a la evidencia pendiente.

## Why

Los consumidores necesitan coordinar un cambio de negocio con una auditoría
síncrona sin escribir directamente en la persistencia de Bitácora. El endpoint
simple actual no distingue reserva, confirmación, cancelación, timeout y
reconciliación; por ello una respuesta perdida puede producir duplicados,
auditorías de cambios no aplicados o éxito de operaciones cuya auditoría
obligatoria quedó incierta. Este cambio convierte la coordinación en un
protocolo persistente, idempotente y auditable, manteniendo intacta la
superficie legacy.

## What Changes

- Agregar la capability reutilizable de coordinación transaccional de auditoría
  para SIEX y futuros consumidores, sin implementar una transacción distribuida
  entre bases de datos.
- Agregar, como contrato TO-BE aprobado, protegido y deshabilitado hasta cumplir los
  gates, las rutas:
  `POST /interno/eventos-de-auditoria/preparar`,
  `POST /interno/eventos-de-auditoria/confirmar`,
  `POST /interno/eventos-de-auditoria/cancelar`,
  `POST /interno/eventos-de-auditoria/reconciliacion` y
  `GET /interno/eventos-de-auditoria/{claveIdempotencia}`.
- Persistir el estado de coordinación en la base `MonitoreoClientes`, colección
  `operacionesAuditoria`, separado de los eventos históricos en la colección
  `bitacoraPortalDivisas`. `operacionesAuditoria` conservará
  `estadoAuditoria`, `estadoCambio`, expiración lógica, historial append-only,
  huella SHA-256 e idempotencia por `idConsumidor + claveIdempotencia`.
- Implementar las transiciones `INICIADA -> PENDIENTE` y las ramas válidas de
  confirmación, cancelación, expiración y reconciliación, incluyendo la
  creación de exactamente un evento histórico al confirmar.
- Definir respuestas repetibles, conflictos de huella, aislamiento por
  consumidor y errores públicos `400`, `401`, `403`, `404`, `409`, `410`, `500`
  y `503` usando el envelope de Portal-Divisas.
- Aplicar autenticación corporativa, allowlist de consumidores, headers
  canónicos, minimización de evidencia y redacción de secretos, headers, PII y
  documentos completos.
- Documentar políticas `AUDITORIA_OBLIGATORIA`,
  `AUDITORIA_DEGRADABLE` y `SIN_AUDITORIA`, timeouts, reintentos limitados,
  consulta posterior a timeout, reconciliación e incidentes.
- Actualizar OpenAPI, contrato, runbook, métricas, alertas y pruebas unitarias,
  HTTP, persistencia real, concurrencia, seguridad, reconciliación y paridad.
- Mantener sin cambios de comportamiento las rutas
  `POST /api/bitacora`, `GET /api/bitacora/:idBitacora` y
  `POST /interno/eventos-de-auditoria`; el endpoint simple conserva su `409`
  histórico para una clave ya registrada.
- **BREAKING** No se introduce una ruptura en la API legacy; las rutas nuevas
  son un contrato adicional y no se habilitarán en producción antes de la
  aprobación de seguridad, datos, pruebas y cutover.
- No realizar backfill, reescritura histórica, dual-write no aprobado,
  eliminación de índices legacy, acceso de consumidores a MongoDB/DocumentDB
  ni cambios en IdP, issuer, audience, algoritmos, scopes o roles.

## Capabilities

### New Capabilities

- `logbook-audit-coordination`: contrato persistente e idempotente para
  preparar, confirmar, cancelar, consultar y reconciliar auditorías de cambios
  de consumidores, incluyendo estados, expiración, unicidad y creación única
  del evento histórico.

### Modified Capabilities

- `logbook-audit`: conservar los endpoints y ownership existentes mientras se
  agrega coordinación interna, una persistencia separada y una política que
  impide el bypass de auditorías obligatorias.
- `logbook-internal-audit-registration`: delimitar que el registro simple
  mantiene su comportamiento histórico y que la confirmación coordinada crea el
  evento final una sola vez, con los nombres canónicos y evidencia mínima.
- `logbook-consumer-authorization`: proteger todas las rutas de coordinación
  con el mismo orden de autenticación, extracción confiable de
  `x-id-consumidor`, allowlist y aislamiento por consumidor.
- `corporate-request-security`: aplicar a las nuevas rutas el contrato de
  headers, distinción `401/403` y redacción corporativa ya vigente, sin
  modificar mecanismos de identidad corporativa.

## Impact

La configuración distinguirá `LOGBOOK_COLLECTION=bitacoraPortalDivisas` de
`LOGBOOK_COORDINATION_COLLECTION=operacionesAuditoria`, ambas dentro de
`LOGBOOK_DB=MonitoreoClientes`; los nombres de variables son parte del diseño
propuesto y no se modificarán valores reales de `.env` en este cambio.

Se afectarán el controlador y DTOs de `src/modules/logbook/presentation`, los
casos de uso, puertos y estados de `application`/`domain`, adaptadores de
MongoDB, DocumentDB y memoria, mappers, configuración de colección e índices,
guards, métricas y logging. También se actualizarán
`docs/portal-divisas-configuraciones-bitacora-v1_0.yaml`,
`docs/contract/logbook-inventory.md`, la documentación de seguridad y el
runbook de operación.

### Reglas obligatorias de implementación

La implementación SHALL cumplir de forma explícita `AGENTS.md`, apartado
`6. Reglas de código y artefactos`:

- aplicar Clean Code y mantener nombres de clases, métodos, funciones y
  variables en inglés; los nombres legacy o del contrato
  `Portal-Divisas` sólo permanecerán en las fronteras de presentación,
  mappers, fixtures y compatibilidad documentada;
- revisar los fixtures Java/Bruno antes de modificar validaciones o errores y
  conservar el envelope de `Portal-Divisas`;
- no editar manualmente `dist/` ni `dist-tools/`; ambas salidas se generarán
  mediante los comandos del proyecto;
- no ejecutar durante el assessment, sin aprobación explícita, dual-write,
  backfill, cambios de esquema, creación o modificación de índices,
  validadores productivos ni cutover;
- no crear ni incorporar un módulo local de Catálogos; su servicio y bounded
  context son externos y quedan fuera de esta coordinación.

El cumplimiento se comprobará en revisión de código, `pnpm architecture`, las
pruebas contractuales/parity y la evidencia de gates; una implementación que
incumpla cualquiera de estas reglas no estará lista para aplicar ni habilitar.

Las pruebas deberán usar fixtures sintéticos y colecciones temporales. La
prueba de unicidad requiere MongoDB/DocumentDB real de prueba con el índice
único habilitado; un mock basado sólo en `find` no es suficiente. La creación
del índice productivo queda sujeta a un gate de despliegue separado y a la
validación del ambiente; la estrategia está aprobada.

### Evidencia, riesgos y gates

- **Fuentes:** `docs/bitacora-audit-transactional-integration-prompt.md`,
  `docs/siex-bitacora-audit-technical-functional-spec.md`,
  `docs/contract/logbook-inventory.md`, la especificación `logbook-audit` y el
  runtime actual de `src/modules/logbook`.
- **Riesgos:** duplicidad bajo concurrencia, confirmación sin cambio efectivo,
  pérdida de respuesta, expiración durante una operación, contradicciones entre
  Bitácora y el consumidor, exposición de snapshots y divergencia Java/Bruno.
- **Aprobaciones:** owner de datos para `operacionesAuditoria` e índice,
  seguridad para allowlist/redacción, owners consumidores para políticas y
  reconciliación, y cutover quedan cubiertos por la aprobación explícita del
  solicitante del 10/12/2026. La evidencia de ejecución y los gates técnicos
  permanecen pendientes cuando corresponda.
- **Rollback:** deshabilitar las rutas nuevas y volver el tráfico al contrato
  legacy/owner aprobado sin borrar ni transformar documentos; conservar la
  evidencia de coordinación para diagnóstico.
- **Telemetría:** conservar únicamente los metadatos derivados de
  `x-id-traza`, `x-id-solicitud` e `idCorrelacion`, junto con operación, estado
  normalizado, status, latencia, tamaño y códigos seguros; agregar métricas
  controladas de pendientes, timeouts, expiraciones, reconciliaciones e
  inconsistencias.
