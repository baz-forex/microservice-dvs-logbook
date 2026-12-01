# Tasks

## 1. Caracterización del contrato de seguridad

- [x] 1.1 Ampliar `tests/catalog-security.test.ts` para fijar la metadata, clases de cifrado, orden de controles y cero invocaciones de casos de uso en los 14 handlers de Catálogos; verificar con `pnpm exec vitest run tests/catalog-security.test.ts`.
- [x] 1.2 Ampliar `tests/logbook-security.test.ts` y `tests/http.test.ts` para demostrar el comportamiento actual de las tres rutas de Bitácora con token, `x-id-acceso` y `consumerId`; verificar que las pruebas identifiquen explícitamente la ausencia actual de validación de acceso antes de modificar la composición.
- [x] 1.3 Registrar en las pruebas de contrato las rutas, casing, status, envelope y campos cifrados existentes; verificar que los fixtures sólo contengan valores sintéticos y no credenciales o llaves persistidas.

## 2. Alineación corporativa de Catálogos

- [x] 2.1 Sustituir en cada handler protegido de `CatalogsController` los wrappers locales por `@UseGuards(ProxyAuthGuard)` y `@UseEncryptionV2(CatalogRequestEncryption, CatalogResponseEncryption)` importados de los paquetes corporativos; verificar por reflexión que la metadata coincide con el patrón del repositorio de referencia.
- [x] 2.2 Retirar del flujo y de `CatalogsModule` los providers locales de autenticación/acceso que queden sin uso, sin crear guards sustitutos; verificar con búsqueda de imports y la prueba de composición que los providers efectivos provienen de `ProxyModule` y `CryptoModule`.
- [x] 2.3 Adaptar únicamente DTOs, serializers o mappers de presentación si el decorator corporativo cambia la conversión de `activo` o el cifrado del resultado; verificar lecturas, registro y actualización cifrados mediante `tests/catalog-security.test.ts`, `tests/http.test.ts` y `tests/contract/catalog-contract.test.ts`.
- [x] 2.4 Actualizar la documentación de Catálogos para describir que el token y `x-id-acceso` se validan con los componentes corporativos directos; verificar que no documente valores reales ni cambie las 14 operaciones legacy.

## 3. Alineación corporativa de Bitácora

- [x] 3.1 Adaptar `AuditConsumerGuard` para que sólo autorice `consumerId`, construya el principal técnico y no inyecte ni invoque `ProxyAuthGuard`; verificar pruebas unitarias de allowlist, `403` y cero acceso a repositorios/casos de uso después del rechazo.
- [x] 3.2 Aplicar directamente `@UseGuards(ProxyAuthGuard, AuditConsumerGuard)` y `@UseEncryptionV2(null, null)` a los tres handlers de `LogbookController`, siguiendo la forma del repositorio de referencia; verificar por metadata y HTTP que ambos controles corporativos ocurren antes del controller.
- [x] 3.3 Cubrir token ausente/inválido/válido, `x-id-acceso` ausente/rechazado/válido, consumidor ausente/no permitido/permitido y dependencia de seguridad no disponible; verificar respuestas `401/403`, ausencia de bypass y cero lecturas o escrituras tras un rechazo.
- [x] 3.4 Actualizar `docs/contract/logbook-inventory.md`, `docs/security/logbook-security-matrix.md` y README para reflejar la validación efectiva de `x-id-acceso` y la separación autenticación/acceso/autorización; verificar coherencia con el envelope `Portal-Divisas` y la allowlist.

## 4. Composición y pruebas con providers reales

- [x] 4.1 Eliminar de `CatalogsModule` y `LogbookModule` la selección automática de `SyntheticProxyAuthGuard` y `SyntheticKeysService` por `NODE_ENV`; verificar que la aplicación resuelva los providers exportados por `CommonModule` sin duplicarlos.
- [x] 4.2 Migrar pruebas aisladas a `overrideProvider` explícitos y agregar pruebas de `ProxyAuthGuard` real con pares RSA efímeros generados en memoria; verificar rechazo de token ausente, malformado y firmado con otra llave, y aceptación del token válido.
- [x] 4.3 Probar `KeysGuard`/`KeysService` con un cliente o servidor HTTP controlado para simular acceso válido, rechazo, timeout y error de red; verificar que ninguna prueba dependa del servicio corporativo real.
- [x] 4.4 Actualizar la guía de pruebas para distinguir suites unitarias con overrides de suites de seguridad con providers reales; verificar que los comandos documentados se ejecuten sin secretos.

## 5. Redacción y telemetría segura

- [x] 5.1 Adaptar la frontera de logging para descartar o redactar los mensajes sensibles emitidos por el flujo corporativo de llaves, sin modificar `node_modules`; verificar con marcadores sintéticos que token, `x-id-acceso`, `consumerId` y material criptográfico no aparezcan en stdout, logs estructurados, métricas ni trazas.
- [x] 5.2 Verificar respuestas de errores corporativos ausentes, inválidos y de dependencia sin causa interna; ejecutar `tests/error-filter.test.ts`, `tests/http-logger.test.ts`, `tests/metrics.test.ts` y las pruebas de seguridad afectadas.
- [x] 5.3 Documentar el riesgo residual de `@gs/crypto@0.1.1` y el gate que impide habilitar el flujo si la redacción no puede garantizarse; verificar que la documentación no incluya headers, tokens o llaves reales.

## 6. Verificación integrada

- [x] 6.1 Ejecutar `pnpm lint && pnpm architecture && pnpm test` y corregir únicamente regresiones atribuibles al cambio; registrar resultados por comando sin incluir datos sensibles.
- [x] 6.2 Ejecutar `pnpm build` y verificar que no se editen manualmente `dist/` ni `dist-tools/`.
- [x] 6.3 Ejecutar `pnpm test:contract`, `pnpm test:e2e` y `pnpm test:parity` cuando sus dependencias externas estén disponibles; si se omiten, registrar explícitamente el requisito faltante y conservarlos como gates de despliegue.
- [x] 6.4 Ejecutar `openspec validate align-corporate-guards-with-reference --type change --strict` y verificar trazabilidad entre cada escenario de `corporate-request-security` y sus pruebas.

## Workflow follow-up

- Verificar el cambio mediante el workflow OpenSpec de verificación después de completar todas las tareas.
- Archivar el cambio sólo después de aprobar paridad, seguridad, rollback y gates externos aplicables.
