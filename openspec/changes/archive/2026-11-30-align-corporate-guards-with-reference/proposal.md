# Proposal

## Why

Los controllers protegidos no reproducen de forma directa el patrón corporativo del repositorio de referencia: algunos delegan la autenticación mediante wrappers locales y las rutas de Bitácora no ejecutan la validación corporativa de `x-id-acceso`. Esto permite que las pruebas sintéticas oculten diferencias respecto del comportamiento real de `ProxyAuthGuard` y `UseEncryptionV2`.

## What Changes

- Usar directamente `ProxyAuthGuard` de `@gs/proxy` en los controllers protegidos, como en el repositorio de referencia, sin crear un guard de autenticación alternativo.
- Usar `UseEncryptionV2` de `@gs/crypto` para ejecutar `KeysGuard` y validar `x-id-acceso` mediante el servicio corporativo de seguridad.
- Adaptar `AuditConsumerGuard` para conservar exclusivamente la autorización de `consumerId` por allowlist, después de los controles corporativos, sin volver a validar el token.
- Retirar del flujo HTTP los wrappers locales que sustituyen o duplican a los guards corporativos, conservando el envelope, las rutas y el contrato `Portal-Divisas`.
- **BREAKING**: las tres operaciones de Bitácora rechazarán solicitudes sin un `x-id-acceso` válido antes de ejecutar sus casos de uso.
- Reemplazar la cobertura basada únicamente en dobles sintéticos por pruebas que demuestren la composición y el comportamiento de los componentes corporativos reales, sin almacenar ni registrar credenciales.

## Capabilities

### New Capabilities

- `corporate-request-security`: Autenticación de solicitudes con `ProxyAuthGuard`, validación de `x-id-acceso` mediante el flujo corporativo de criptografía y autorización posterior del consumidor de Bitácora.

### Modified Capabilities

Ninguna; el proyecto todavía no tiene especificaciones principales publicadas.

## Impact

- Código: controllers de `catalogs` y `logbook`, guards locales existentes, composición de sus módulos y decoradores de seguridad/cifrado.
- API: las rutas y payloads permanecen sin cambios; Bitácora empieza a exigir efectivamente `x-id-acceso`, además de `token` y `consumerId`.
- Dependencias: se reutilizan `@gs/proxy@0.1.1` y `@gs/crypto@0.1.1`; no se agregan paquetes.
- Sistemas externos: proxy corporativo y servicio de seguridad que resuelve las llaves asociadas a `x-id-acceso`.
- Pruebas: seguridad unitaria, composición Nest y contrato HTTP, incluyendo ausencia, invalidez y validez de ambos headers.
- Seguridad operativa: ningún token, identificador de acceso, llave, credencial, `consumerId` o PII puede aparecer en logs, fixtures o trazas.
