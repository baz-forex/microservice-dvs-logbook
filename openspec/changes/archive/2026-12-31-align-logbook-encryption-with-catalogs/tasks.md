# Tasks

## 1. Alinear el adaptador con Catalogs

- [x] 1.1 Comparar la versión instalada de Catalogs con Logbook y documentar la matriz final de campos request/response por handler; verificar que cada propiedad protegida tenga una clase de metadata explícita y que el envelope quede fuera.
- [x] 1.2 Ajustar `LogbookEncryptionInterceptor` para delegar con el `ExecutionContext` y metadata originales del handler, eliminando el `metadataHandler` dinámico y la lista fija de campos; verificar mediante reflexión que `EncryptionInterceptorV2` recibe las clases declaradas por `UseLogbookEncryption`.
- [x] 1.3 Conservar en el adaptador sólo las diferencias legítimas de Logbook: normalización de tipos, documentos/arreglos anidados y envelope legacy; verificar que campos funcionales no cifrados permitidos lleguen sin modificación y que una falla criptográfica no ejecute el handler.
- [x] 1.4 Completar `QueryAuditRequestEncryption` y las demás clases de metadata conforme a la matriz aprobada; verificar con `getEncryptionMethod` que cada campo esperado usa `AES_GCM` y que ningún campo público del envelope tiene metadata.

## 2. Pruebas de frontera y seguridad

- [x] 2.1 Agregar pruebas unitarias sintéticas que envíen las propiedades cifradas de `AuditQueryDto` y verifiquen que el handler recibe `idModulo`, fechas e `idUsuario` desencriptados antes de la ejecución.
- [x] 2.2 Agregar pruebas de round-trip para registro y coordinación, cubriendo strings, booleanos, números, objetos y arreglos anidados; verificar que se conservan los tipos funcionales.
- [x] 2.3 Agregar pruebas de respuesta exitosa y de error para verificar que sólo `resultado` y los datos funcionales declarados se protegen, mientras `codigo`, `mensaje`, `folio`, `info`, `detalle`, status y correlación permanecen legibles.
- [x] 2.4 Verificar con pruebas de composición que `ProxyAuthGuard`, `KeysGuard` y `AuditConsumerGuard` conservan el orden y que un rechazo de autenticación, acceso o consumidor no desencripta ni ejecuta el caso de uso.

## 3. Contrato, documentación e integración

- [x] 3.1 Actualizar `docs/contract/logbook-inventory.md` y `docs/migration/corporate-integration.md` para describir metadata efectiva, campos protegidos por operación, delegación a `EncryptionInterceptorV2`, límites y rollback; verificar que no se incluyan credenciales, llaves, ciphertexts reales ni PII.
- [x] 3.2 Ejecutar pruebas HTTP sintéticas de las dos rutas legacy y las seis rutas internas/coordinadas; verificar rutas, métodos, status, autorización, envelope y correlación sin cambios.
- [x] 3.3 Ejecutar `pnpm test`, `pnpm build`, `pnpm type-check`, `pnpm architecture`, `pnpm lint` y `openspec validate "align-logbook-encryption-with-catalogs" --type change --strict`; verificar que el cambio no importe código interno de Catalogs ni modifique persistencia.

## Workflow follow-up

- Revisar compatibilidad con consumidores antes de habilitar tráfico compartido.
- Verificar el cambio y archivarlo sólo después de reconciliar contrato y evidencias.
