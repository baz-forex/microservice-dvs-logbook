# Proposal

## Why

Logbook necesita integrar y verificar las convenciones corporativas locales
sin alterar sus contratos de auditoría. Este cambio materializa las tareas
6.1–6.3 de `standardize-dvs-corporate-libraries` desde la raíz de Logbook.

## What Changes

- Alinear composición y configuración manteniendo reglas de auditoría,
  autorización de consumidor, persistencia y fronteras DDD.
- Justificar wrappers conservados y probar cualquier sustitución.
- Completar regresiones de HTTP, autorización, cifrado, errores, redacción,
  correlación, persistencia, configuración, health y Swagger.
- Verificar fixtures locales, smoke y comandos; actualizar
  `docs/contract/logbook-inventory.md` y la guía de desarrollo con límites,
  versiones, resultados y reversión del diff.

## Capabilities

### New Capabilities

- `corporate-integration-verification`: verificación local reproducible de
  integración instalada y fixtures, con procedencia, diagnóstico de
  divergencias y distinción entre paquetes reales y dobles.

### Modified Capabilities

Ninguna. Se preservan los requisitos de `corporate-request-security`,
`corporate-observability` y los contratos funcionales de Logbook. El cambio
activo `add-transactional-audit-coordination` mantiene su seguimiento propio.

## Impact

Composición, configuración, `src/common/`, límites de `src/modules/logbook/`,
pruebas, smoke y documentación. El cambio previo de `src/main.ts` debe
conservarse. No se incorpora código de Catalogs, no se publican paquetes ni
se escriben datos compartidos; Mongo local sólo se utiliza si una prueba
lo necesita y se delimita su alcance.

Coordinador:
`../microservice-dvs-template/openspec/changes/standardize-dvs-corporate-libraries/`.
Las pruebas locales no certifican persistencia productiva ni paridad remota.
