# Tasks

## 1. Frontera de seguridad y headers canónicos

- [x] 1.1 Cambiar `AuditConsumerGuard`, el principal autorizado y la documentación Swagger para leer únicamente `x-id-consumidor`, propagar `idConsumidor` y rechazar solicitudes que sólo envíen `consumerId`; verificar autorización permitida, ausencia y rechazo sin ejecutar casos de uso en `tests/logbook-security.test.ts` y `tests/http.test.ts`.
- [x] 1.2 Cambiar `src/common/correlation.ts`, `src/common/response.interceptor.ts`, `src/common/all-exceptions.filter.ts` y `src/common/metrics.interceptor.ts` para usar únicamente `x-id-correlacion`, generarlo cuando falte y propagarlo junto con `x-request-id`; verificar respuestas, errores, folio y métricas con pruebas unitarias y HTTP.
- [x] 1.3 Actualizar `src/common/http-logger.ts` y las pruebas de redacción para cubrir `x-id-consumidor`, `idConsumidor`, `x-id-correlacion` e `idCorrelacion` sin registrar valores sensibles; verificar que no aparezcan valores sintéticos protegidos en logs.

## 2. Rename de aplicación y persistencia

- [x] 2.1 Renombrar `consumerId` a `idConsumidor` en puertos, comandos, casos de uso, repositorios MongoDB/DocumentDB/en memoria y adaptadores, conservando la separación DDD; verificar con `pnpm type-check` y las pruebas de casos de uso y puertos.
- [x] 2.2 Completar el rename `correlationId` a `idCorrelacion` en dominio, casos de uso, mappers, documentos de infraestructura, métricas, normalización e interceptores; verificar con búsqueda estática y `tests/logbook-mapper.test.ts`, `tests/logbook-use-cases.test.ts` y `tests/metrics.test.ts`.
- [x] 2.3 Actualizar el mapper y las operaciones de persistencia para escribir y leer únicamente `idConsumidor` e `idCorrelacion`, excluir documentos sin campos canónicos de las consultas nuevas y no convertir documentos legacy; verificar con pruebas de mapper, persistencia e integración MongoDB.
- [x] 2.4 Reemplazar el índice de idempotencia administrado por el runtime por `{ idConsumidor: 1, claveIdempotencia: 1 }` con filtro parcial canónico, sin backfill, dual-write ni actualización de documentos; verificar la definición del índice y los casos de duplicidad por consumidor.

## 3. Contrato, fixtures y documentación

- [x] 3.1 Actualizar `tests/http.test.ts`, `tests/smoke.test.ts`, `tests/validation.test.ts` y fixtures para enviar sólo `x-id-consumidor` y `x-id-correlacion`, verificando que los headers legacy no autoricen ni correlacionen solicitudes.
- [x] 3.2 Actualizar `tests/parity/compare-logbook.ts` y sus normalizadores para comparar los identificadores canónicos sin introducir compatibilidad con Java legacy ni modificar fixtures que representen evidencia histórica.
- [x] 3.3 Actualizar `README.md`, `src/modules/logbook/README.md`, `docs/contract/logbook-inventory.md`, `docs/security/logbook-security-matrix.md` y el YAML contractual para distinguir el contrato canónico de la evidencia histórica y declarar explícitamente que no hay fallback, dual-write ni backfill.

## 4. Verificación de integración y despliegue

- [x] 4.1 Ejecutar `pnpm lint`, `pnpm architecture` y `pnpm test`; confirmar compilación, límites DDD, seguridad, persistencia canónica y rechazo de headers legacy.
- [x] 4.2 Ejecutar `pnpm build` y `openspec validate "migrate-logbook-canonical-identifiers" --type change --strict`; confirmar que no se modificaron `dist/` ni `dist-tools/`.
- [x] 4.3 Ejecutar el preflight del entorno objetivo para inspeccionar índices y conflictos de datos canónicos sin modificar documentos; registrar el resultado y detener el despliegue si el índice canónico no puede crearse de forma segura.
- [x] 4.4 Verificar el procedimiento de rollback de código e índices, incluyendo la decisión explícita sobre el índice legacy, sin revertir ni transformar documentos históricos.

## Workflow follow-up

- Solicitar revisión de seguridad, consumidores, persistencia e infraestructura antes del cutover.
- Ejecutar `openspec verify --change "migrate-logbook-canonical-identifiers"` antes de archivar.
