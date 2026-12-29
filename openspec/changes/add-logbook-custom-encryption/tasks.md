# Tasks

## 1. Metadata y adaptador criptográfico

- [x] 1.1 Definir las clases de metadata de request/response para los DTOs de
  registro, consulta y coordinación, incluyendo la política recursiva de
  `datosAnteriores`, `datosActuales` y `datosVerificados`; verificar con pruebas
  unitarias que strings, booleanos, números, arreglos y objetos anidados
  conservan su tipo después del round-trip sintético.
- [x] 1.2 Implementar el interceptor adaptador de Logbook sobre
  `EncryptionInterceptorV2`, separando datos funcionales de envelope y
  protegiendo fallas de transformación; verificar que un fallo no ejecute el
  caso de uso ni devuelva datos funcionales en claro.
- [x] 1.3 Crear `UseLogbookEncryption` con guard, metadata e interceptor
  corporativos; verificar por reflexión que conserva el guard de llaves y que
  no duplica la autorización de consumidor.

## 2. Integración en LogbookController

- [x] 2.1 Sustituir `@UseEncryptionV2(null, null)` en los ocho handlers de
  `logbook.controller.ts`; verificar que las dos rutas legacy y las seis rutas
  internas/coordinadas usan el decorador custom sin cambiar rutas, métodos ni
  status.
- [x] 2.2 Verificar la secuencia de seguridad con pruebas HTTP: token, acceso y
  consumidor rechazados antes del desencriptado, caso de uso y persistencia;
  comprobar respuestas 401/403, correlación y ausencia de secretos en logs.
- [x] 2.3 Verificar éxito y errores 400/404/409/410/500/503 con payloads
  cifrados sintéticos; comprobar que `mensaje`, `folio`, `codigo`, `info`,
  `detalle`, status y `x-id-correlacion` permanecen legibles mientras los datos
  funcionales quedan cifrados.

## 3. Compatibilidad y contrato

- [x] 3.1 Completar fixtures de cifrado para registro, consulta y coordinación,
  incluyendo objetos anidados, arrays, valores opcionales y round-trip;
  verificar serialización y que no se cifren headers ni envelope.
- [x] 3.2 Verificar Swagger, versionado URI, correlación canónica, redacción y
  persistencia controlada con la política custom; ejecutar las suites
  pertinentes sin Mongo productivo ni SUPERVISER.
- [x] 3.3 Actualizar `docs/contract/logbook-inventory.md` y
  `docs/migration/corporate-integration.md` con la frontera de cifrado,
  algoritmos/metadata efectivos, límites, dobles, evidencia y reversión;
  verificar que los comandos documentados sean reproducibles y no expongan
  credenciales.

## 4. Integración final

- [x] 4.1 Ejecutar `pnpm test`, `pnpm build`, `pnpm type-check`,
  `pnpm architecture`, `pnpm lint`, smoke sintético y validación estricta de
  OpenSpec; verificar que no se modifiquen datos persistidos ni el cambio
  concurrente `add-transactional-audit-coordination`.

## Workflow follow-up

- Revisar la compatibilidad del cifrado funcional con consumidores antes de
  habilitar tráfico compartido.
- Verificar la implementación y archivar el cambio sólo después de reconciliar
  el contrato y las evidencias.
