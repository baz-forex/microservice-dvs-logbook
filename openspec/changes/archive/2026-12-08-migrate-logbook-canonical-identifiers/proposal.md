# Proposal

> Registro histórico del cambio archivado. Describe el estado y la propuesta
> previos a la migración; el comportamiento vigente está en
> `openspec/specs/logbook-audit/spec.md`.

## Why

El contrato documenta `x-id-consumidor` y `x-id-correlacion`, pero el runtime
NestJS todavía conserva nombres legacy en headers, modelos, métricas y
persistencia. Esto mantiene una divergencia entre el contrato aprobado y el
comportamiento ejecutable, e impide tratar la integración como estable.

## What Changes

- **BREAKING** Aceptar únicamente `x-id-consumidor` como header de consumidor;
  retirar `consumerId` como alias de transporte.
- **BREAKING** Aceptar únicamente `x-id-correlacion` como header de
  correlación; retirar `x-correlation-id` como alias de transporte.
- **BREAKING** Renombrar `consumerId` a `idConsumidor` en los modelos,
  puertos, casos de uso, principal autorizado, mappers, persistencia e índice
  de idempotencia donde represente el identificador contractual del consumidor.
- **BREAKING** Renombrar `correlationId` a `idCorrelacion` en modelos, casos de
  uso, mappers, persistencia, métricas, interceptores, filtros y pruebas.
- **BREAKING** Escribir y leer únicamente los campos canónicos
  `idConsumidor` e `idCorrelacion`; no implementar fallback, aliases,
  dual-write ni backfill.
- Excluir explícitamente del runtime y de las pruebas de NestJS los documentos,
  headers e índices legacy; no modificar documentos históricos.
- Actualizar OpenSpec, documentación, Swagger, fixtures y pruebas para reflejar
  exclusivamente el contrato canónico.

## Capabilities

### New Capabilities

<!-- No se introduce una capability nueva. -->

### Modified Capabilities

- `corporate-request-security`: la identidad técnica de Bitácora se recibe
  únicamente mediante `x-id-consumidor`.
- `logbook-consumer-authorization`: la autorización y el principal usan
  `idConsumidor` derivado del header canónico.
- `logbook-audit`: la correlación de transporte usa únicamente
  `x-id-correlacion` y se representa internamente como `idCorrelacion`.
- `logbook-internal-audit-registration`: el registro obtiene, propaga y
  persiste `idCorrelacion` sin aceptar nombres legacy.

## Impact

Controlador y guard de Logbook, middleware de correlación, interceptores,
filtro de excepciones, métricas, logger/redactor, dominio, puertos, casos de
uso, mappers y repositorios MongoDB/DocumentDB/en memoria. También se
actualizarán Swagger, documentación contractual, fixtures y pruebas unitarias,
HTTP, integración y paridad.

El cambio es incompatible con consumidores que todavía envíen headers o campos
legacy. No incluye migración de datos, backfill, dual-write, modificación de
documentos históricos ni compatibilidad con colecciones legacy.
