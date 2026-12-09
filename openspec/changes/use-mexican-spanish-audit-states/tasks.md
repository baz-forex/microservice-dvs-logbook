# Tasks

## 1. Estados canónicos del dominio y runtime

- [x] 1.1 Sustituir los valores de estados de auditoría y cambio por sus valores canónicos en español en el dominio, máquina de transiciones, casos de uso y repositorios; verificar que las pruebas unitarias cubran cada transición permitida y rechacen transiciones no soportadas.
- [x] 1.2 Actualizar los mappers de respuesta y persistencia para usar directamente los valores canónicos en español y rechazar estados fuera del conjunto soportado; verificar round-trip de documentos de coordinación y respuestas HTTP.
- [x] 1.3 Actualizar pruebas y fixtures sintéticos para estados en español y retirar expectativas en inglés; verificar búsqueda de los literales ingleses anteriores en fuentes y fixtures de coordinación.

## 2. Motivos de transición y contrato

- [x] 2.1 Sustituir los motivos ingleses de preparación, confirmación, cancelación, expiración y reconciliación por valores controlados en español; verificar que cada transición genere el motivo esperado en `historialTransiciones.motivo`.
- [x] 2.2 Alinear DTOs, validación, contratos, ejemplos y documentación operativa con los motivos en español; verificar valores aceptados/rechazados con pruebas HTTP y validación de contrato.
- [x] 2.3 Verificar que `estadoAnterior`, `estadoNuevo` y `motivo` de cada transición se devuelvan y persistan en español; cubrir creación, cancelación, confirmación, expiración y reconciliación en pruebas de persistencia.
- [x] 2.4 Sustituir `APPLIED`, `NOT_APPLIED`, `UNKNOWN` e `INCONSISTENT` por `APLICADO`, `NO_APLICADO`, `DESCONOCIDO` e `INCONSISTENTE` en el enum, caso de uso y fixtures de reconciliación; verificar que los resultados elijan las mismas transiciones y que los tokens ingleses sean rechazados.
- [x] 2.5 Alinear el DTO, el enum de validación, el esquema Swagger, el YAML y los ejemplos con los resultados canónicos; verificar aceptación/rechazo con pruebas HTTP y validación del contrato.

## 3. Verificación integral

- [x] 3.1 Ejecutar `pnpm lint`, `pnpm architecture` y `pnpm test`; verificar tipos, límites arquitectónicos, transiciones, validación, respuestas y persistencia después del cambio de resultados.
- [x] 3.2 Ejecutar `openspec validate "use-mexican-spanish-audit-states" --type change --strict` y revisar el diff; verificar que el cambio activo `add-transactional-audit-coordination` permanezca intacto.
