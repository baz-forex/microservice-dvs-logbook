# Tasks

## 1. Composición de guards de Logbook

- [x] 1.1 Mover `ProxyAuthGuard` al nivel de `LogbookController` y retirar su
  declaración repetida de los handlers, conservando `UseEncryptionV2(null,
  null)` y `AuditConsumerGuard` en cada operación; verificar que no se
  duplique `KeysGuard` y que las rutas no cambien.
- [x] 1.2 Actualizar `tests/logbook-security.test.ts` para inspeccionar la
  metadata combinada de controller y handlers de todas las rutas, comprobando
  el orden efectivo `ProxyAuthGuard`, `KeysGuard`, `AuditConsumerGuard` y la
  permanencia de la metadata de cifrado; verificar con la prueba de seguridad.

## 2. Contrato OpenAPI común

- [x] 2.1 Declarar en `LogbookController` el requisito combinado de los
  esquemas `proxy-token` y `proxy-access`, junto con `x-id-consumidor`, sin
  introducir nombres ni valores de credenciales; verificar que la configuración
  existente siga definiendo los nombres reales de los headers.
- [x] 2.2 Agregar una aserción del documento Swagger generado que confirme que
  todas las operaciones de Bitácora incluyen el requisito corporativo combinado
  y el header `x-id-consumidor`; verificar que no se expongan valores de
  tokens, accesos o llaves.

## 3. Rechazo HTTP y regresión

- [x] 3.1 Ampliar `tests/http.test.ts` con una solicitud que envíe token y
  consumidor sintéticos válidos, pero un `x-id-acceso` rechazado, y comprobar
  `401`, envelope seguro y ausencia de ejecución o persistencia de la
  operación protegida.
- [x] 3.2 Ejecutar `pnpm type-check`, `pnpm architecture` y las pruebas HTTP y
  de seguridad relacionadas; verificar que las respuestas autorizadas,
  `401/403`, redacción y contrato `Portal-Divisas` existentes permanezcan
  estables.
