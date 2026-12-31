# Tasks

## 1. Completar metadata de cifrado

- [x] 1.1 Inventariar los ocho handlers y construir la matriz final de campos funcionales de request/response; verificar que cada campo aprobado tenga metadata explícita y que ningún campo público del envelope la tenga.
- [x] 1.2 Completar las clases de metadata de registro, consulta y coordinación con `AES_GCM` para todos los campos de request aprobados; verificar cada propiedad con `getEncryptionMethod`.
- [x] 1.3 Mantener `LogbookResponseEncryption.resultado` con `RSA_OAEP` y parametrizar la metadata anidada para que las hojas funcionales del response usen `RSA_OAEP`, sin sobrescribir metadata raíz; verificar raíz, objetos y arreglos con reflexión.

## 2. Corregir la frontera request/response

- [x] 2.1 Actualizar `LogbookEncryptionInterceptor` para conservar el `ExecutionContext` original, aplicar el algoritmo según la dirección y restaurar campos opcionales en el body efectivo que entrega `EncryptionInterceptorV2`; verificar que una falla no ejecute el handler.
- [x] 2.2 Cambiar `getAuditEvent()` para producir el envelope antes de la frontera criptográfica, conservando la respuesta HTTP final, status, correlación y comportamiento de error; verificar que `resultado` exista antes de cifrar.
- [x] 2.3 Verificar que `codigo`, `mensaje`, `folio`, `info`, `detalle`, status, correlación, tokens y headers nunca reciban metadata criptográfica; agregar pruebas para respuestas exitosas y de error.

## 3. Pruebas de todos los endpoints

- [x] 3.1 Agregar pruebas unitarias para requests cifrados de consulta, registro y coordinación, cubriendo strings, booleanos, números, objetos y arreglos; verificar tipos funcionales antes del caso de uso.
- [x] 3.2 Agregar pruebas unitarias para responses envueltos y raw, incluyendo `GET /api/bitacora/:idBitacora`; verificar que todos los datos funcionales se cifran con `RSA_OAEP` y el envelope queda legible.
- [x] 3.3 Agregar pruebas de composición para `ProxyAuthGuard`, `KeysGuard` y `AuditConsumerGuard`; verificar que los rechazos 401/403 ocurren antes de desencriptar o ejecutar.
- [x] 3.4 Ejecutar pruebas HTTP sintéticas de las dos rutas legacy y las seis rutas internas/coordinadas; verificar rutas, métodos, status, autorización, cifrado selectivo, envelope y correlación.

## 4. Contrato y validación

- [x] 4.1 Actualizar `docs/contract/logbook-inventory.md` y `docs/migration/corporate-integration.md` con la matriz final, algoritmos por dirección, límites, envelope y rollback; verificar ausencia de secretos, ciphertexts reales y PII.
- [x] 4.2 Ejecutar `pnpm test`, `pnpm build`, `pnpm type-check`, `pnpm architecture`, `pnpm lint` y `openspec validate "complete-logbook-request-response-encryption" --type change --strict`; verificar que no haya imports internos de Catalogs ni cambios de persistencia.

## Workflow follow-up

- Revisar la compatibilidad del ciphertext RSA_OAEP con cada consumidor antes de habilitar tráfico compartido.
- Verificar el cambio y archivarlo sólo después de reconciliar contrato y evidencias.
