# Tasks

## 1. Autorización del consumidor

- [x] 1.1 Actualizar el contexto del puerto de autorización para recibir la identidad candidata del header sin introducir tipos HTTP en aplicación; verificar con `pnpm exec vitest run tests/logbook-ports.test.ts`.
- [x] 1.2 Modificar `AuditConsumerGuard` para ejecutar primero `ProxyAuthGuard` y leer `consumerId` desde la solicitud; verificar pruebas unitarias de orden, `401/403` y cero invocaciones al repositorio/caso de uso tras rechazo.
- [x] 1.3 Ajustar `CorporateAuditConsumerAuthorization` para comprobar la pertenencia del valor a `LOGBOOK_ALLOWED_CONSUMERS` y construir `{ consumerId }`; verificar consumidor permitido, header ausente y consumidor no permitido.
- [x] 1.4 Reemplazar en las pruebas HTTP el middleware sintético que asigna `request.user` por el header `consumerId`, y verificar registro, consulta por filtros y consulta individual con `pnpm exec vitest run tests/http.test.ts`.

## 2. Contrato HTTP y observabilidad

- [x] 2.1 Documentar `consumerId` como header obligatorio de `LogbookController` sin modificar las rutas ni el envelope `Portal-Divisas`; verificar el documento OpenAPI generado y las pruebas HTTP existentes.
- [x] 2.2 Incorporar `consumerId` a la redacción y exclusión explícita del logger HTTP, sin registrar la allowlist ni valores reales; verificar solicitudes exitosas y rechazadas con `pnpm exec vitest run tests/http-logger.test.ts tests/http.test.ts`.
- [x] 2.3 Actualizar `.env.example`, `README.md`, `docs/contract/logbook-inventory.md` y `docs/security/logbook-security-matrix.md` con el contrato del header, la premisa aprobada del proxy y las respuestas `401/403`; verificar que no se incluyan tokens, credenciales, llaves, headers reales ni PII.

## 3. Verificación integral

- [x] 3.1 Ejecutar `pnpm lint`, `pnpm architecture` y `pnpm test`; verificar compilación, frontera DDD y suite completa sin regresiones de `catalogs`.
- [x] 3.2 Documentar despliegue y rollback por versión/routing, tratando el comportamiento confirmado del proxy como premisa y verificando que la reversión no requiera borrar eventos ni modificar `MonitoreoClientes.bitacoraPortalDivisas`.

## Workflow follow-up

- Archivar el cambio después de revisar la implementación y completar sus pruebas locales.
