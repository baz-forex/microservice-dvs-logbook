# Tasks

## 1. Composición común y configuración

- [x] 1.1 Crear `src/modules/common/common.module.ts` y `src/modules/common/index.ts` con `@Global()`, registrando `HttpModule`, `HealthModule`, `ProxyModule`, `CryptoModule` y `MongooseModule.forFeature([])`; verificar que los archivos compilen y que el módulo no declare controladores ni providers de negocio.
- [x] 1.2 Integrar `CommonModule` en `AppModule`, retirar los imports redundantes de `HealthModule`, `ProxyModule` y `CryptoModule` de la composición funcional, y conservar los providers/adaptadores específicos de catálogos; verificar con `pnpm type-check` y la prueba de composición.
- [x] 1.3 Alinear la carga y validación de configuración para prefijo, versión, headers de proxy/seguridad y variables corporativas, sin exigir dependencias externas en memoria/test; verificar con `pnpm exec vitest run tests/config.test.ts`.
- [x] 1.4 Actualizar `.env.example` y la documentación operativa relacionada con las variables usadas por health, proxy, crypto, HTTP y persistencia, sin incluir valores reales; verificar que no existan tokens, llaves o credenciales versionadas.

## 2. Health, versionado y Swagger

- [x] 2.1 Configurar `VersioningType.URI`, separar el prefijo global de la versión y conservar la ruta derivada usada para logs y consumidores; verificar las rutas resultantes con una prueba HTTP de bootstrap.
- [x] 2.2 Sustituir el `HealthController` propio por los endpoints de `@gs/health`, habilitando `/health` y `/status` y retirando `/readiness`; verificar respuestas HTTP 200, resultado `Ok`, resultado vacío de status y ausencia de duplicados.
- [x] 2.3 Ajustar Swagger para reflejar el prefijo, versión y headers configurables, manteniendo las 14 operaciones de catálogo y excluyendo rutas TEF; verificar con la prueba HTTP y la suite de contrato.
- [x] 2.4 Actualizar las pruebas y documentación de health para dejar explícito que `@gs/health@0.1.1` no comprueba MongoDB, DocumentDB ni APIs externas; verificar con `pnpm exec vitest run tests/http.test.ts tests/smoke.test.ts`.

## 3. Seguridad e integraciones transversales

- [x] 3.1 Mantener `CorporateProxyGuard`, `CatalogEncryptionInterceptor` y `UseCatalogEncryption` como adaptadores de presentation/infrastructure, resolviendo proxy y crypto desde `CommonModule`; verificar los escenarios 401/403 y cifrado con `pnpm exec vitest run tests/catalog-security.test.ts tests/http.test.ts`.
- [x] 3.2 Confirmar que futuros consumos HTTP se mantengan en adaptadores de infraestructura mediante puertos, sin importar NestJS, Axios o Express desde `domain`; verificar con `pnpm architecture` y una prueba de composición de `HttpModule`.
- [x] 3.3 Conservar MongoDB nativo, DocumentDB mediante `DocumentDBModule` y memoria sin conexiones externas; mantener `MongooseModule.forFeature([])` sin esquemas de negocio; verificar con `pnpm exec vitest run tests/composition.test.ts tests/config.test.ts`.
- [x] 3.4 Agregar o ajustar pruebas de límites DDD para impedir imports de infraestructura en `src/modules/catalogs/domain`; verificar con `pnpm architecture`.

## 4. Integración y validación final

- [x] 4.1 Ejecutar la suite completa y corregir regresiones de rutas, envelopes, headers, validación y persistencia; verificar con `pnpm test`.
- [x] 4.2 Compilar la aplicación y las herramientas de contrato; verificar con `pnpm build` y `pnpm build:tools`.
- [x] 4.3 Ejecutar la validación recomendada completa; verificar con `pnpm lint && pnpm architecture && pnpm test`.
- [x] 4.4 Ejecutar `pnpm test:contract`, `pnpm test:e2e` y `pnpm test:parity` cuando estén disponibles la colección Bruno, el gateway y los endpoints Java/Nest configurados; registrar explícitamente cualquier prueba omitida por dependencia externa.

## Workflow follow-up

- Revisar los artefactos y completar la implementación mediante `openspec apply`.
- Ejecutar `openspec validate "integrate-common-module" --type change --strict` antes de archivar.
- Archivar el cambio únicamente después de verificar implementación, contrato y rollback.
