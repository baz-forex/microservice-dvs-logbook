# Proposal

## Why

`LogbookController` declara los guards corporativos y `UseEncryptionV2`, pero sus
headers `token` y `x-id-acceso` no están asociados a todas sus operaciones en
Swagger. Además, la metadata efectiva coloca `KeysGuard` antes de
`ProxyAuthGuard`, lo que no refleja la cadena contractual de autenticación y
complica demostrar que un acceso inválido se rechaza antes de autorizar al
consumidor.

## What Changes

- Declarar los esquemas de seguridad configurables para `token` y
  `x-id-acceso` a nivel de `LogbookController`, aplicándolos a todos sus
  endpoints junto con `x-id-consumidor`.
- Ajustar la composición de decorators para que la cadena efectiva sea
  `ProxyAuthGuard`, `KeysGuard` y `AuditConsumerGuard`, sin crear guards
  alternativos ni cambiar el contrato de credenciales corporativas.
- Agregar cobertura de reflexión y HTTP para verificar el orden de guards, el
  rechazo `401` de un `x-id-acceso` inválido y que no se ejecute la operación
  protegida después del rechazo.
- Mantener rutas, payloads, envelopes `Portal-Divisas`, allowlist,
  persistencia, datos y credenciales sin cambios.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `corporate-request-security`: asegurar que la autenticación del token y la
  validación de `x-id-acceso` se ejecuten en el orden contractual, y que el
  contrato OpenAPI documente ambos headers en todas las operaciones de Bitácora.
- `logbook-consumer-authorization`: asegurar que `AuditConsumerGuard` sólo
  reciba solicitudes después de superar autenticación y validación de acceso,
  conservando la autorización por `x-id-consumidor`.

## Impact

- **Código:** `src/modules/logbook/presentation/logbook.controller.ts`.
- **Pruebas:** `tests/logbook-security.test.ts` y `tests/http.test.ts`.
- **Contrato/documentación:** metadata Swagger generada para las rutas de
  `LogbookController`; no se modifican rutas ni respuestas.
- **Dependencias:** se conservan `@gs/proxy`, `@gs/crypto` y sus guards
  instalados; no se agregan dependencias.
- **Seguridad y datos:** no se leen, migran ni modifican datos; no se cambian
  tokens, llaves, secretos ni configuración de credenciales.
