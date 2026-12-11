# Tasks

## 1. Contrato OpenAPI y header opcional

- [x] 1.1 Actualizar la metadata Swagger generada para declarar
  `x-id-correlacion` como header opcional únicamente en las seis operaciones
  bajo `/interno/eventos-de-auditoria`, conservando `token`,
  `x-id-acceso` y `x-id-consumidor` como headers obligatorios; verificar que
  las rutas legacy `/api/bitacora` no reciban el parámetro accidentalmente.
- [x] 1.2 Alinear la versión Swagger generada a `1.1.0` y actualizar la prueba
  de OpenAPI para comprobar versión, obligatoriedad de los tres headers de
  seguridad y opcionalidad de `x-id-correlacion` en las seis operaciones.
- [x] 1.3 Actualizar el contrato YAML, inventario, matriz de seguridad, README,
  prompts y documentación del módulo para reflejar la visibilidad opcional de
  `x-id-correlacion`; verificar que no se vuelva obligatorio ni se altere la
  generación automática cuando falte.

## 2. Cobertura de logger y redacción

- [x] 2.1 Agregar una prueba de fallo de inicialización del monitoreo o logger
  corporativo; verificar que el arranque rechace el error, exponga un mensaje
  accionable y no active un logger fallback inseguro.
- [x] 2.2 Agregar pruebas de normalización de URL HTTP con query string y
  valores sensibles; verificar que el log conserve sólo la ruta normalizada,
  respete el límite de longitud y no emita la query.
- [x] 2.3 Ejecutar las pruebas unitarias de logger, seguridad y bootstrap;
  verificar que tokens, headers, cuerpos, queries, PII y material criptográfico
  sigan redactados.

## 3. Evidencia de integración MongoDB

- [x] 3.1 Ejecutar `tests/logbook-mongo.integration.test.ts` con
  `LOGBOOK_MONGO_TEST_RUN=true` y `LOGBOOK_MONGO_TEST_URI` apuntando a un
  MongoDB de pruebas; verificar registro, consulta, lookup, deduplicación,
  índices y limpieza de la colección temporal.
- [x] 3.2 Ejecutar `tests/audit-coordination-mongo.integration.test.ts` con
  `LOGBOOK_COORDINATION_MONGO_TEST_RUN=true` y
  `LOGBOOK_COORDINATION_MONGO_TEST_URI` apuntando a un MongoDB de pruebas;
  verificar unicidad, confirmación concurrente, creación única del evento y
  limpieza de colecciones temporales.
- [x] 3.3 Registrar la evidencia de ambiente, resultados y cualquier excepción
  sin incluir URI real, credenciales, PII ni nombres de colecciones productivas;
  verificar que las pruebas no escriban en `MonitoreoClientes`.

## 4. Seguimiento OpenSpec y documentación de aprobación

- [x] 4.1 Actualizar el seguimiento de
  `align-corporate-logger-correlation-headers/tasks.md` para indicar que la
  aprobación contractual ya está registrada y que sólo permanecen gates o
  evidencia operativa; verificar que no queden instrucciones contradictorias.
- [x] 4.2 Alinear los artefactos de este cambio con el contrato aprobado,
  fuentes de evidencia, riesgos, rollback y telemetría permitida; verificar
  `openspec validate "complete-logbook-verification-and-correlation-contract"
  --type change --strict`.

## 5. Verificación integrada

- [x] 5.1 Ejecutar `pnpm test`, `pnpm type-check`, `pnpm architecture` y
  `pnpm build`; verificar que la suite completa pase y que sólo se omitan
  pruebas por una dependencia externa explícitamente documentada.
- [x] 5.2 Revisar el documento OpenAPI generado y ejecutar una búsqueda estática
  de headers obligatorios/opcionales, aliases legacy, métricas locales y
  secretos; verificar consistencia entre runtime, YAML, documentación y
  pruebas.
- [x] 5.3 Revisar el diff final y verificar que no existan cambios de datos,
  esquemas, índices productivos, backfill, dual-write ni credenciales reales.

## Workflow follow-up

- Archivar el cambio después de la revisión y aprobación del plan implementado.
- Ejecutar `openspec verify` antes de archivarlo.
