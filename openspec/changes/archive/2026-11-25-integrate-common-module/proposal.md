# Proposal

## Why

El servicio registra actualmente `HealthModule` y un controlador de salud propio, mientras que el proyecto de referencia concentra las integraciones transversales en un `CommonModule` global. Esta divergencia duplica responsabilidades, deja inconsistentes las rutas de health/status y dificulta reutilizar de forma uniforme HTTP, proxy, crypto y Mongoose sin romper la arquitectura DDD.

## What Changes

- Crear un `CommonModule` global alineado con `docs/common-module-configuration.md` y el proyecto de referencia.
- Registrar y exportar `HttpModule`, `HealthModule`, `ProxyModule`, `CryptoModule` y `MongooseModule.forFeature([])`.
- Sustituir el controlador de health propio por los endpoints de `@gs/health`, incluyendo versionado URI y `/status`.
- Ajustar el bootstrap, prefijo, versionado, Swagger y configuración de entorno para conservar las rutas de catálogo y el contrato `Portal-Divisas`.
- Usar las integraciones de proxy y crypto desde el módulo común, conservando `CorporateProxyGuard` y la adaptación de cifrado específica de catálogos.
- Mantener la separación DDD: las dependencias externas permanecerán en composición e infraestructura, y los casos de uso continuarán dependiendo de puertos.
- Mantener MongoDB nativo y DocumentDB mediante sus adaptadores actuales; `MongooseModule.forFeature([])` será un punto transversal de extensión sin mover esquemas al módulo común.
- Agregar cobertura de composición, health/status, seguridad, cifrado, Swagger y persistencia.

## Capabilities

### New Capabilities

- `common-module-runtime`: Integraciones transversales globales para HTTP, health, proxy, crypto y Mongoose, con configuración compatible con el servicio.
- `service-health`: Endpoints versionados de health y status provistos por el módulo corporativo común.

### Modified Capabilities

<!-- No se modifican los requisitos funcionales existentes de catálogos, seguridad o persistencia; se conserva su contrato mientras cambia la composición interna. -->

## Impact

- Código afectado: `src/app.module.ts`, `src/main.ts`, configuración de entorno, `src/modules/common/`, `src/health/` y composición de `src/modules/catalogs/`.
- API: cambia la implementación de health y se incorpora `/status`; las 14 operaciones de catálogo y sus rutas legacy deben permanecer compatibles.
- Dependencias: se reutilizan las dependencias corporativas y NestJS ya declaradas; no se agregan secretos ni credenciales.
- Sistemas externos: proxy corporativo, servicio de llaves crypto, MongoDB/DocumentDB y eventuales consumidores HTTP.
