# Proposal

## Why

La implementación actual de cifrado de Logbook declara clases de metadata por
operación, pero el interceptor custom decide los campos mediante una lista
local y reemplaza la metadata del handler por clases dinámicas. Como resultado,
las propiedades agregadas a `QueryAuditRequestEncryption` no llegan a
`EncryptionInterceptorV2` y el `body` de `POST /api/bitacora` permanece sin
desencriptar.

Este cambio alinea Logbook con la implementación efectiva de Catalogs,
reutilizando el contrato de `@gs/crypto`, las clases de metadata del decorador y
el flujo de pruebas de Catalogs, sin crear una dependencia de runtime con ese
microservicio externo.

## What Changes

- Sustituir la lógica local de detección y metadata dinámica de
  `LogbookEncryptionInterceptor` por el patrón de Catalogs, delegando en
  `EncryptionInterceptorV2` con la metadata original del handler.
- Mantener clases explícitas de request y response por operación, incluyendo
  las propiedades de `AuditQueryDto` que el contrato determine como cifradas.
- Conservar la adaptación específica de Logbook para sus envelopes, respuestas
  legacy, tipos funcionales, objetos anidados y valores opcionales.
- Reproducir las pruebas de Catalogs para verificar metadata, desencriptado del
  request, cifrado selectivo de la respuesta, tipos y exclusión del envelope.
- Mantener guards, rutas, métodos, status HTTP, autorización de consumidor,
  correlación, redacción y contratos legacy sin incorporar código interno de
  Catalogs.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `logbook-audit`: las operaciones de Logbook deben aplicar la metadata de
  cifrado declarada por cada handler para desencriptar el request y cifrar sólo
  los datos funcionales de la respuesta.
- `corporate-request-security`: la frontera de cifrado debe conservar el orden
  corporativo y delegar la transformación en `EncryptionInterceptorV2`, sin
  bypass por heurísticas locales ni alterar la autorización previa.

## Impact

- `src/modules/logbook/presentation/logbook-encryption.interceptor.ts`
- `src/modules/logbook/presentation/logbook-crypto.dto.ts`
- `src/modules/logbook/presentation/logbook-encryption.decorator.ts`, sólo si
  se requiere para conservar la metadata original de Catalogs
- `src/modules/logbook/presentation/logbook.controller.ts`
- `tests/logbook-encryption.test.ts` y fixtures sintéticos
- Delta specs y documentación de contrato/migración de Logbook
- Dependencia existente `@gs/crypto`; no se agregan primitivas criptográficas,
  módulos de Catalogs ni dependencias de runtime entre microservicios
