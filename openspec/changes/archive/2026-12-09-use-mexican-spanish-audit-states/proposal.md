# Proposal

## Why

La coordinación de auditoría actualmente mezcla estados y motivos en inglés dentro del dominio y el runtime con valores en español en algunas respuestas y documentos contractuales. Unificar la representación en español de México evita esa discrepancia y hace que los documentos de `operacionesAuditoria`, las transiciones y las respuestas sean coherentes y legibles para quienes operan el servicio.

## What Changes

- Usar valores de estado y resultados de reconciliación en español de México en el dominio, runtime, contrato HTTP y respuestas de coordinación de auditoría.
- Aplicar la misma convención a `historialTransiciones.estadoAnterior`, `estadoNuevo` y `motivo`.
- Alinear los motivos aceptados por las operaciones y registrados en el historial con el vocabulario contractual en español.
- Aceptar únicamente `APLICADO`, `NO_APLICADO`, `DESCONOCIDO` e `INCONSISTENTE` como resultados de reconciliación; rechazar los tokens ingleses anteriores, sin aliases.
- Conservar en inglés los identificadores de código y mantener los nombres de propiedades; la regla aplica a los valores de estados, resultados y motivos de coordinación.
- No implementar lectura compatible, conversión ni backfill de valores ingleses existentes. Los registros en inglés son datos de prueba que serán eliminados por el usuario fuera de este cambio.
- No modificar el cambio OpenSpec `add-transactional-audit-coordination`.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `logbook-audit`: precisar que la coordinación de auditoría usa valores en español de México para sus estados y motivos en runtime, respuestas, persistencia e historial de transiciones.

## Impact

El cambio afecta el modelo y las reglas de transición en `src/modules/logbook/domain/audit-coordination.ts`, los casos de uso, los DTOs y mappers de presentación, el mapper de persistencia de `operacionesAuditoria`, y las pruebas que validan estados, resultados y motivos. También requiere alinear el contrato, ejemplos y documentación de coordinación. El cambio de tokens de entrada es incompatible con consumidores que aún envíen los resultados en inglés; no habrá aliases. No agrega dependencias, no cambia la estructura de los documentos y no incluye limpieza de datos: los registros sintéticos existentes serán eliminados por el usuario.
