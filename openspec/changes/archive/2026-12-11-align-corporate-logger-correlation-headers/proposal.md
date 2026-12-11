# Proposal

## Why

La integración actual con `@gs/logger@0.1.1` agrega redacción propia y
correlación extendida con `x-id-solicitud` y `x-id-traza`, aunque este
microservicio no utiliza gateway ni necesita esos headers. Además, conserva un
`MetricsSink` en memoria que acumula eventos por proceso sin un exportador
operativo, creando estado local sin utilidad contractual ni garantía de
persistencia.

Se requiere alinear el logging con el patrón corporativo del repositorio de
referencia sin reintroducir sus riesgos conocidos: headers y cuerpos HTTP sin
sanitizar, debug de MongoDB o mensajes con material criptográfico. La frontera
del servicio conservará únicamente `token`, `x-id-acceso`, `x-id-consumidor` y
`x-id-correlacion`; este último continuará generándose cuando no sea enviado.

## What Changes

- Integrar el logger corporativo con una inicialización temprana y protegida,
  conservando el formato, transports y `MonitoringModule` de `@gs/logger`.
- Mantener `RedactingLogger` y sanitización explícita como controles de
  seguridad; no copiar el debug de Mongoose ni logs sensibles del repositorio
  de referencia.
- Eliminar completamente el subsistema local de métricas en memoria:
  `MetricsSink`, `MetricsInterceptor`, sus interfaces, providers, archivos de
  pruebas y referencias documentales activas.
- Conservar únicamente el monitoreo corporativo de `@gs/logger`; esta decisión
  no crea un reemplazo local ni modifica los transports corporativos.
- Aplicar una allowlist de observabilidad para que el logger HTTP no registre
  headers completos, cuerpos completos, credenciales, tokens, PII ni material
  criptográfico.
- Sanitizar metadata estructurada antes de serializarla en
  `CorporateAuditLoggerAdapter`.
- **BREAKING** Eliminar completamente `x-id-solicitud` y `x-id-traza` del
  middleware, respuestas HTTP, logs, pruebas, OpenAPI y documentación.
- Eliminar los conceptos internos `requestId` y `traceId` derivados de esos
  headers.
- Conservar `x-id-consumidor` para autenticación/autorización local mediante
  `LOGBOOK_ALLOWED_CONSUMERS`.
- Conservar `x-id-correlacion` como único header de correlación permitido;
  generarlo en la frontera cuando falte y usarlo para `folio`, auditoría y
  telemetría segura.
- Actualizar el contrato y OpenAPI conforme a la política de cambios
  incompatibles, publicando una nueva versión contractual antes de habilitar
  consumidores afectados.
- Actualizar pruebas, runbooks, inventario de contrato y especificaciones
  activas; conservar los artefactos OpenSpec archivados como evidencia histórica.

## Capabilities

### New Capabilities

- `corporate-observability`: integración segura del logger corporativo,
  sanitización de logs HTTP y de aplicación, monitoreo y correlación única
  mediante `x-id-correlacion`.

### Modified Capabilities

- `logbook-audit`: retirar `x-id-solicitud` y `x-id-traza` del contrato de
  correlación, propagación y observabilidad, conservando `idCorrelacion`.

## Impact

Se afectarán `src/main.ts`, `src/app.module.ts`,
`src/common/{correlation,http-logger,redacting-logger,normalizer,all-exceptions.filter}.ts`,
`src/common/providers.ts` y
`src/modules/logbook/infrastructure/corporate-audit-logger.adapter.ts`.

Se eliminarán `src/common/metrics.ts`, `src/common/metrics.interceptor.ts`,
`tests/metrics.test.ts` y `tests/coordination-metrics.test.ts`. También se
actualizarán las pruebas de HTTP, correlación, smoke, redacción y paridad;
`docs/`, `README.md`, el OpenAPI y las especificaciones activas de OpenSpec
dejarán de describir métricas locales de este servicio. No se modificarán
`dist/` ni `dist-tools/`, no se hará backfill, dual-write, migración de
documentos ni cambio de persistencia.

## Evidence and governance

- **Fuentes de evidencia:** runtime de `src/`, pruebas HTTP/unitarias en
  `tests/`, contrato `docs/portal-divisas-configuraciones-bitacora-v1_0.yaml`,
  inventario `docs/contract/logbook-inventory.md`, matriz
  `docs/security/logbook-security-matrix.md` y registro de consumidores
  descrito en el inventario.
- **Riesgos y gaps aceptados:** consumidores directos podrían depender de los
  headers retirados; la redacción puede reducir contexto diagnóstico; el
  monitoreo corporativo requiere configuración válida. La estrategia y la
  publicación de la versión 1.1.0 quedaron aprobadas explícitamente el
  10/12/2026.
- **Aprobaciones:** owner de Bitácora, consumidores afectados, seguridad,
  arquitectura, datos y autorización de publicación del contrato breaking
  quedan registradas como aprobadas por el solicitante; no se copian nombres,
  correos ni contenido de comunicaciones corporativas.
- **Rollback:** revertir código/configuración y regresar el routing a la
  versión contractual anterior; no eliminar ni transformar documentos
  persistidos, índices ni datos.
- **Telemetría permitida:** `idCorrelacion`, operación normalizada, status,
  latencia, tipo de error y resultado de redacción. No se mantienen métricas
  locales ni se registran credenciales, headers, cuerpos, queries o PII.
