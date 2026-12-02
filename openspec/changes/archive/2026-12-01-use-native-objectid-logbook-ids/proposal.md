# Proposal

## Why

La bitácora actualmente usa timestamps serializados como `_id` string. Ese
valor no representa una llave primaria nativa de MongoDB, puede producir
identificadores con semántica temporal en lugar de identidad técnica y mantiene
un modelo de persistencia incorrecto para los nuevos eventos.

## What Changes

- **BREAKING** Validar que el identificador de un nuevo evento sea un
  hexadecimal válido de MongoDB `ObjectId`.
- Persistir el `_id` de nuevos eventos como BSON `ObjectId`, no como string.
- Convertir el `ObjectId` a string hexadecimal únicamente en la frontera HTTP y
  en el modelo de aplicación.
- Convertir los parámetros de `GET /api/bitacora/:idBitacora` a `ObjectId`
  antes de consultar MongoDB.
- Construir los rangos de fecha de `POST /api/bitacora` sobre `_id` como
  `ObjectId`, manteniendo el orden descendente para nuevos eventos.
- Excluir de las consultas los documentos existentes cuyo `_id` sea string.
- Dejar intactos los documentos legacy y excluir cualquier backfill,
  conversión, dual-write, creación de índices o cambio de colección.
- Actualizar DTOs, mappers, persistencia, validaciones y pruebas relacionadas.

## Capabilities

### New Capabilities

- `logbook-audit-identifiers`: Identificadores nativos `ObjectId` para nuevos
  eventos de auditoría y consultas restringidas a esa representación.

### Modified Capabilities

- Ninguna.

## Impact

- **Código:** `src/modules/logbook/presentation`, `application` e
  `infrastructure`, principalmente validación, mapper y operaciones de
  persistencia.
- **Contrato HTTP:** el campo `id` de registro y el parámetro `idBitacora`
  requerirán formato hexadecimal válido de `ObjectId`.
- **Persistencia:** los nuevos documentos usarán `_id` BSON `ObjectId`; los
  documentos legacy string permanecerán sin soporte.
- **Pruebas:** se actualizarán fixtures y pruebas unitarias, de persistencia y
  HTTP para usar identificadores `ObjectId`.
- **Fuera de alcance:** migración de datos, actualización de referencias
  `idBitacora*` en otros bounded contexts, cambios al Java legacy, índices,
  validadores MongoDB y compatibilidad de lectura legacy.
