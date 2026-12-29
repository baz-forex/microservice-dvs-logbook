# Proposal

## Why

`LogbookController` aplica `@UseEncryptionV2(null, null)`, lo que conserva la
integración de llaves corporativas pero no define metadata para desencriptar los
datos funcionales de entrada ni encriptar selectivamente los datos funcionales
de salida. Esto deja a Logbook sin el mismo adaptador de contrato que Catalogs,
aunque ambos microservicios requieren cifrado corporativo en sus operaciones
HTTP.

## What Changes

- Crear un decorador e interceptor custom de Logbook, siguiendo el patrón de
  Catalogs, para integrar `KeysGuard`/`EncryptionInterceptorV2` con metadata
  específica del bounded context.
- Definir clases de cifrado para los DTOs y respuestas funcionales de registro,
  consultas y coordinación.
- Desencriptar los datos funcionales del payload antes de validación y ejecución
  del caso de uso.
- Encriptar los datos funcionales del response, incluyendo estructuras anidadas
  de auditoría, sin cifrar el envelope corporativo.
- Aplicar el decorador a todos los handlers de `logbook.controller.ts`.
- Mantener legibles `mensaje`, `folio`, `codigo`, `info`, `detalle`, status HTTP,
  `x-id-correlacion` y los headers corporativos.
- Agregar regresiones con material sintético para tipos escalares, documentos
  anidados, errores, autorización previa, correlación, serialización, Swagger y
  todos los endpoints.
- Actualizar la guía de integración, inventario contractual y fixtures con la
  distinción entre datos funcionales cifrados y metadata/envelope legible.

## Capabilities

### New Capabilities

Ninguna. El comportamiento pertenece al bounded context existente de Logbook.

### Modified Capabilities

- `logbook-audit`: las operaciones de auditoría deben transformar
  criptográficamente sus datos funcionales de entrada y salida, conservando
  legibles el envelope, status y correlación.

## Impact

- `src/modules/logbook/presentation/`: decorador, interceptor y clases de
  metadata de cifrado.
- `src/modules/logbook/presentation/logbook.controller.ts`: sustitución de
  `@UseEncryptionV2(null, null)` en los ocho handlers.
- `tests/`: regresiones HTTP, cifrado sintético, errores y compatibilidad.
- `docs/contract/logbook-inventory.md` y
  `docs/migration/corporate-integration.md`: contrato y evidencia.
- Dependencia existente `@gs/crypto`; no se agregan primitivas criptográficas ni
  paquetes nuevos.

El cambio debe conservar las rutas, métodos, estados, autorización, persistencia,
correlación y envelopes vigentes. No modifica datos persistidos ni requiere
Mongo local para las pruebas sintéticas.
