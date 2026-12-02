# Proposal

## Why

El dominio Bitácora de `api-portal-divisas` combina dos responsabilidades que deben entenderse antes de migrar: consultas HTTP sobre `MonitoreoClientes.bitacoraPortalDivisas` y auditoría síncrona invocada por `Catalogos`, `Core`, `SIEX` y varias capacidades de `TEF`. La extracción hacia `microservice-dvs-logbook` necesita un assessment verificable que preserve el contrato `Portal-Divisas`, la seguridad observada y la trazabilidad sin convertir una falla de auditoría en un bypass de reglas de negocio.

## What Changes

- Ejecutar el assessment técnico-funcional AS-IS de Bitácora con evidencia de código Java, OpenAPI, properties, pruebas, documentación y metadatos locales de MongoDB obtenidos en modo solo lectura.
- Inventariar módulos, clases, servicios, modelos, DTOs, casos de uso y reglas de `api/bitacora`, distinguiendo el módulo central de las bitácoras específicas que pertenecen a otros dominios.
- Reconciliar endpoints, métodos, casing, requests, responses, validaciones, paginación, ordenamiento, filtros, errores y códigos HTTP de las rutas centrales y relacionadas.
- Documentar persistencia, campos BSON, conversiones, consultas, agregaciones, índices observados, consistencia, concurrencia, idempotencia y riesgos MongoDB/DocumentDB.
- Documentar Spring Security AS-IS, incluyendo filtros, matchers, JWT RS256, roles demostrados, claims, IP/User-Agent, headers técnicos, 401/403, CORS, CSRF, sesiones, logs y gaps; sin inventar un IdP, issuer, audience, JWKS, scopes o roles.
- Mapear dependencias con `Catalogos`, `Core`, `Digital`, `SIEX`, `TEF`, `Usuarios`, `Auth`, `SCIM`, `Middleware` y `MonitoreoClientes`, junto con ownership, ACLs y riesgos de acoplamiento.
- Implementar, después del baseline aprobado, el módulo `logbook` usando la copia local de `src/modules/catalogs` únicamente como referencia estructural y de patrones; esa copia no representa una capability funcional ni un consumidor de `logbook`.
- Exponer el endpoint nuevo TO-BE `POST /interno/eventos-de-auditoria` para registro servicio-a-servicio, con allowlist corporativa, idempotencia y owner de escritura exclusivo de NestJS; no es una ruta Java legacy.
- Planear pruebas de paridad Java/NestJS, contrato, seguridad, persistencia, observabilidad, shadow traffic, cutover y rollback.
- Incluir como actividad final la limpieza de la copia local de `catalogs`, condicionada a verificar que `logbook` sea independiente y que no queden referencias runtime; esta limpieza no constituye el retiro del microservicio propietario externo ni un cutover de Catálogos.
- Mantener fuera de alcance la migración o backfill de datos, dual-write no aprobado, escrituras contra datos compartidos durante el assessment, cambios de esquema/índices/validadores, modificaciones del Java legacy, cambios de seguridad del resto de la aplicación y cualquier cutover no aprobado. La seguridad runtime nueva queda limitada al módulo `logbook` y a adaptadores corporativos ya demostrados.

## Capabilities

### New Capabilities

- `logbook-audit`: capacidad de auditoría y consulta compatible con el contrato legacy, con límites explícitos entre registro, consulta, referencias de auditoría y bitácoras propiedad de otros contextos.

### Modified Capabilities

- Ninguna.

## Impact

- **Fuente AS-IS:** `/Users/phinder2024/Devs/BAZ/backend/divisas/api-portal-divisas`, principalmente `api/bitacora`, `security`, `general`, consumidores de `BitacoraServiceImpl`, OpenAPI, properties, pruebas y `docs/migration/domain-extraction-sequence.md`.
- **Destino:** `/Users/phinder2024/Devs/BAZ/backend/divisas/microservice-dvs-logbook`; las tareas posteriores al baseline usarán `src/modules/logbook/` y conservarán DDD estricto: `presentation -> application -> domain <- infrastructure`.
- **Referencia estructural local:** `src/modules/catalogs/` fue una copia de referencia para la implementación; no pertenece funcionalmente a este microservicio, no tiene consumidores locales de `logbook` y no debe componerse en runtime.

## Aclaración de alcance

La copia local de `catalogs` no es el microservicio propietario ni una capability
funcional de este repositorio. No se migran consumidores de Catálogos desde aquí,
no se ejecuta cutover productivo de Catálogos y su eliminación local es limpieza
de código de referencia. Los gates 7.2–7.4 continúan aplicando únicamente al
cutover operativo del dominio `logbook`.
- **Persistencia central observada:** `MonitoreoClientes.bitacoraPortalDivisas`; las colecciones `bitacora*` de `Middleware`, clientes, cuestionarios y beneficios quedan como dependencias/capacidades separadas hasta aprobar ownership.
- **Contrato:** conservar envelope `codigo`, `mensaje`, `folio`, `info`, `detalles`, `resultado`, códigos `Portal-Divisas`, headers configurables y trazabilidad `traceId`/`requestId`.
- **Riesgos principales:** PII en auditoría, falta de índices más allá de `_id_` en la observación local, ausencia de idempotencia explícita, auditoría síncrona, autorización amplia por prefijo y divergencias entre OpenAPI, mappings y comportamiento efectivo.
