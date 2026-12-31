# Tasks

## 0. Cumplimiento de reglas del repositorio

- [x] 0.1 Revisar y registrar el cumplimiento de `AGENTS.md`, sección `6. Reglas de código y artefactos`, antes de implementar; verificar Clean Code, identificadores de código en inglés, separación de nombres contractuales mediante DTOs/mappers y que no se cree ni incorpore un módulo local de Catálogos, servicio externo a este repositorio.
- [x] 0.2 Antes de modificar validación, errores, status o envelopes, revisar fixtures Java/Bruno y documentar la evidencia de paridad; verificar que se conserve el envelope y casing de `Portal-Divisas`.
- [x] 0.3 Confirmar que `dist/` y `dist-tools/` sólo se generen mediante comandos del proyecto y que el assessment no incluya dual-write, backfill, cambios de esquema, índices, validadores productivos ni cutover sin aprobación explícita.

## 1. Modelo de dominio y contratos de aplicación

- [x] 1.1 Definir el agregado de coordinación, estados técnicos/funcionales, motivos y transiciones permitidas en `src/modules/logbook/domain`; verificar con pruebas unitarias que se rechacen saltos inválidos, estados finales sin reconciliación y `ESTADO_DESCONOCIDO` persistido.
- [x] 1.2 Implementar la normalización y huella SHA-256 canónica de la operación, excluyendo headers, tokens, correlación y timestamps; verificar con pruebas de claves ordenadas, valores normalizados, cambios de contenido y ausencia de huella en respuestas/logs.
- [x] 1.3 Agregar puertos, comandos, resultados y errores de coordinación en `src/modules/logbook/application`; verificar que la capa de aplicación no importe NestJS, MongoDB, DocumentDB ni HTTP mediante `pnpm architecture`.
- [x] 1.4 Implementar los casos de uso de preparar, confirmar, cancelar, consultar y reconciliar; verificar preparación/repetición, las cinco decisiones de reconciliación, políticas obligatorias y no bypass con pruebas de casos de uso.

## 2. Persistencia y consistencia

- [x] 2.1 Declarar `LOGBOOK_COORDINATION_COLLECTION=operacionesAuditoria` junto con `LOGBOOK_DB=MonitoreoClientes` y `LOGBOOK_COLLECTION=bitacoraPortalDivisas`; verificar que la configuración distinga la colección histórica de la colección de coordinación sin leer `.env` ni crear recursos.
- [x] 2.2 Crear mappers y documentos explícitos para `MonitoreoClientes.operacionesAuditoria`, con BSON Date UTC, historial append-only y campos opcionales sanitizados; verificar round-trip de mapper y ausencia de modelos legacy compartidos.
- [x] 2.3 Implementar los puertos de coordinación en memoria, MongoDB y DocumentDB con aislamiento por `idConsumidor`; verificar que consultas cruzadas devuelvan ausencia y que la suite `NODE_ENV=test` conserve comportamiento determinista.
- [x] 2.4 Implementar la unicidad real `idConsumidor + claveIdempotencia`, el manejo de duplicados concurrentes y la comparación de `huellaOperacion`; verificar conflictos `IDEMPOTENCY_CONFLICT` sin escrituras adicionales.
- [x] 2.5 Implementar la frontera de confirmación que actualiza la operación y crea o recupera exactamente un evento histórico, incluyendo expiración lógica y recuperación idempotente; verificar que cancelar no escriba eventos y confirmar repetido devuelva el mismo `idBitacora`.
- [x] 2.6 Agregar la definición del índice `ux_operacionesAuditoria_idConsumidor_claveIdempotencia` como paso administrado y documentar el preflight del owner de datos; verificar la definición en fixtures/adaptadores sin crear índices productivos durante pruebas locales no autorizadas.
- [x] 2.7 Ejecutar una prueba de integración con MongoDB/DocumentDB temporal e índice único real para preparaciones y confirmaciones concurrentes, conflicto de huella y aislamiento por consumidor; verificar un solo documento de coordinación, un solo evento y limpieza de colecciones al finalizar.

## 3. HTTP, seguridad y compatibilidad

- [x] 3.1 Crear DTOs estrictos y mappers de respuesta para las cinco rutas nuevas, incluyendo `descripcionAccion`, motivos, resultados de reconciliación, límites y rechazo de propiedades extra; verificar `400` sin tocar persistencia.
- [x] 3.2 Extender `LogbookController` con las rutas de coordinación detrás de los guards corporativos en el orden existente; verificar `201` para preparación nueva, `200` para repeticiones/transiciones y `404/409/410` conforme al estado.
- [x] 3.3 Aplicar headers canónicos, principal confiable y aislamiento de operaciones a las rutas nuevas sin aceptar `idConsumidor` en body; verificar `401` antes de leer identidad, `403` sin caso de uso y consulta cruzada sin filtración.
- [x] 3.4 Sustituir en el runtime los headers actuales de solicitud y traza por `x-id-solicitud` y `x-id-traza` en `src/common/correlation.ts`, `src/common/metrics.interceptor.ts`, redacción, propagación y pruebas; verificar que sólo los nombres canónicos nuevos se generen, propaguen y acepten.
- [x] 3.5 Mapear errores de dominio, validación, persistencia y timeout al envelope `Portal-Divisas-Configuraciones-Bitacora`, conservando `codigo`, `mensaje`, `folio`, `info`/`detalles` permitidos; verificar códigos públicos y ausencia de causas internas.
- [x] 3.6 Mantener separadas las rutas legacy y el registro simple, incluyendo su `409` histórico y filtros/casing/envelope; verificar paridad Java/Bruno de las rutas HTTP existentes antes y después de agregar la superficie nueva. La paridad del flujo interno sin endpoint Java equivalente queda exceptuada por alcance y documentada como `parity-waived-by-scope`.

## 4. Datos sensibles, política y observabilidad

- [x] 4.1 Aplicar allowlist y límites a `datosAnteriores`, `datosActuales` y `datosVerificados`, rechazando operadores NoSQL, profundidad, cantidad, tamaño, secretos y PII no permitida; verificar pruebas negativas de validación y persistencia.
- [x] 4.2 Agregar métricas controladas para pendientes, reconciliaciones, inconsistencias, expiraciones, timeouts y antigüedad máxima, sin usar consumidores, usuarios o snapshots como dimensiones; verificar nombres, cardinalidad y redacción en `tests/metrics.test.ts`.
- [x] 4.3 Extender logger, errores y trazas para conservar sólo metadatos derivados de `x-id-traza`, `x-id-solicitud` e `idCorrelacion`, operación, estado, status, latencia, tamaño y códigos seguros; verificar con fixtures sintéticos que no aparezcan tokens, headers, JWT, huellas ni cuerpos completos.
- [x] 4.4 Documentar en el contrato y runbook las políticas `AUDITORIA_OBLIGATORIA`, `AUDITORIA_DEGRADABLE` y `SIN_AUDITORIA`, timeouts, backoff, horarios de reconciliación, escalamiento e incidente inconsistente; verificar que los ejemplos no contengan infraestructura, credenciales, PII ni datos productivos.

## 5. Contrato, feature gate y despliegue controlado

- [x] 5.1 Actualizar `docs/portal-divisas-configuraciones-bitacora-v1_0.yaml`, `docs/contract/logbook-inventory.md` y Swagger con las cinco rutas TO-BE, payloads, estados, errores, headers y respuestas; verificar que las rutas legacy no cambien mediante revisión de diff contractual.
- [x] 5.2 Implementar el feature gate de coordinación y su configuración segura, dejando las rutas fuera de tráfico productivo hasta completar aprobaciones; verificar que el gate incompleto no habilite endpoints y que el endpoint simple continúe disponible.
- [x] 5.3 Documentar base `MonitoreoClientes`, ambas colecciones, variables de configuración, ownership, índices, preflight, rollback y decisión sobre índices legacy en `docs/security`, `docs/operations` y la documentación de Logbook; verificar pasos reproducibles sin backfill, dual-write ni modificación histórica.
- [x] 5.4 Agregar matrices/fixtures sintéticos para preparación, confirmación, cancelación, expiración, timeout, las cinco reconciliaciones, seguridad, persistencia fallida y auditoría obligatoria; verificar que ninguna fixture contenga secretos, headers reales, PII o documentos productivos.

## 6. Verificación integral y gates

- [x] 6.1 Ejecutar `pnpm lint`, `pnpm architecture` y `pnpm test`; verificar compilación TypeScript, límites DDD, estados, seguridad, redacción, compatibilidad legacy y coordinación en memoria.
- [x] 6.2 Ejecutar `pnpm build` y `openspec validate "add-transactional-audit-coordination" --type change --strict`; verificar que todos los artefactos sean coherentes y que no se editen `dist/` ni `dist-tools/`.
- [x] 6.3 Ejecutar las pruebas de contrato Bruno y paridad Java/Nest disponibles, separando evidencia legacy de evidencia TO-BE; verificar status, casing, envelope, filtros, orden y errores de las rutas legacy. La paridad de `POST /api/bitacora` pasó con `logbook-envelope` y `correlation-presence` aprobadas. Las dos solicitudes legacy Bruno fueron ejecutadas: la consulta por ID respondió `200` con envelope válido y la consulta por fecha respondió `500` con envelope legacy válido por la omisión de `idUsuario` y el `NullPointerException` conocido en Java. Por aprobación explícita del solicitante, y dado que Java Legacy no puede modificarse dentro de este alcance, el `500` queda clasificado como excepción aprobada y no bloquea este cambio; se conserva como riesgo operativo. El flujo interno sin endpoint Java equivalente queda exceptuado por alcance.
- [x] 6.4 Ejecutar el preflight del entorno objetivo para revisar colección, índice y conflictos canónicos sin modificar documentos; verificar que el despliegue se detenga si el índice o la unicidad no son seguros.
- [x] 6.5 Obtener aprobaciones explícitas de seguridad, owner de datos, consumidores, operación y cutover; verificar el registro de riesgos, gaps, rollback, telemetría correlacionable, umbrales y cumplimiento de `AGENTS.md` §6 antes de habilitar el feature gate.

## Workflow follow-up

- Solicitar revisión de `proposal.md`, `specs/`, `design.md` y `tasks.md` antes de iniciar implementación.
- Ejecutar `openspec verify --change "add-transactional-audit-coordination"` después de aplicar y probar el cambio.
- Archivar únicamente después de cerrar los gates de seguridad, datos, persistencia, consumidores, operación y cutover.
