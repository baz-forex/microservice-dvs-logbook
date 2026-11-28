# Tasks

## 1. Parser y filtro de errores corporativos

- [x] 1.1 Crear el parser de errores corporativos para `401`, usando `Types.ObjectId`, el prefijo `Portal-Divisas-Configuraciones-Catalogos`, el patrón `401.Portal-Divisas-Configuraciones-Catalogos.401401`, la URL `info` correspondiente y los headers `x-codigo`, `x-mensaje`, `x-folio`, `x-info` y `x-detalle`; normalizar errores no tipados de `KeysGuard` al detalle público de consulta de llaves; verificar body, headers, folio y conversión de arreglos con pruebas unitarias.
- [x] 1.2 Ajustar `HttpExceptionFilter` para enrutar únicamente las excepciones corporativas `401` al parser nuevo, conservar sus detalles públicos originales y mantener `response()` para éxito, validación y errores de negocio; verificar la separación mediante pruebas de filtro.
- [x] 1.3 Mantener la sanitización de detalles sin registrar ni publicar tokens, llaves, cookies, headers sensibles ni causas internas de red; verificar casos con detalles seguros y sensibles en pruebas unitarias.

## 2. Integración de guards y frontera HTTP

- [x] 2.1 Ajustar `CorporateProxyGuard` para delegar la autenticación del JWT en `ProxyAuthGuard` y no sustituir con `403` la ausencia o invalidez del acceso que debe procesar `KeysGuard`; verificar los escenarios de proxy inválido, acceso ausente y acceso rechazado.
- [x] 2.2 Confirmar que `UseCatalogEncryption` conserva la lógica de `KeysGuard` mediante `CorporateKeysGuard` después del guard de controlador y que las excepciones ocurren antes del controlador, caso de uso y persistencia; verificar metadatos, orden de guards y no invocación mediante pruebas de frontera.
- [x] 2.3 Conservar la separación DDD y el registro de `ProxyModule`/`CryptoModule`, sin importar paquetes HTTP o corporativos desde `domain` o `application`; verificar con `pnpm architecture` y `pnpm type-check`.

## 3. Contrato y regresiones

- [x] 3.1 Agregar pruebas para el detalle original de `ProxyAuthGuard`, el detalle de acceso ausente/no válido y `Ocurrió un error al consultar las llaves.` usando dobles o un stub local controlado, sin credenciales reales; verificar HTTP 401, body, headers y ausencia de persistencia.
- [x] 3.2 Agregar regresiones para respuestas exitosas, validación, ausencia de información y errores de negocio, comprobando que mantienen el envelope vigente de Portal-Divisas y no usan `detalle` corporativo; verificar con la suite HTTP focalizada.
- [x] 3.3 Actualizar `docs/diagnostico-401-consulta-llaves.md` y la matriz contractual para documentar el prefijo `Portal-Divisas-Configuraciones-Catalogos`, la propiedad `detalle`, los mensajes originales y la diferencia con errores no corporativos; verificar que no contengan tokens, llaves ni PII.

## 4. Verificación integrada

- [x] 4.1 Ejecutar `pnpm lint`, `pnpm architecture`, `pnpm type-check` y `pnpm test`; verificar que la suite completa pase y que no se alteren los 14 endpoints de catálogo.
- [x] 4.2 Ejecutar las pruebas de contrato disponibles y, cuando existan las variables externas aprobadas, las pruebas E2E/paridad; verificar el envelope 401 contra la referencia y reportar separadamente cualquier bloqueo ambiental.
