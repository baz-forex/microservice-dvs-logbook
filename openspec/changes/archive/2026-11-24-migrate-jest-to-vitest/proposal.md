# Proposal

## Why

El proyecto mantiene Jest y `ts-jest` como una capa de transformación y ejecución separada del flujo actual de TypeScript. Migrar a Vitest simplifica la herramienta de pruebas, elimina configuración específica de Jest y mantiene una ejecución compatible con Node y TypeScript.

## What Changes

- Sustituir Jest, `ts-jest` y sus tipos por Vitest en las dependencias de desarrollo.
- Reemplazar los scripts de pruebas unitarias, watch y E2E para ejecutar Vitest.
- Reemplazar las configuraciones de Jest por una configuración equivalente de Vitest para Node, globals, descubrimiento de pruebas y cobertura.
- Actualizar los tipos globales de TypeScript de Jest a Vitest.
- Migrar los usos existentes de `jest.fn()` y `jest.spyOn()` a `vi.fn()` y `vi.spyOn()`.
- Regenerar `pnpm-lock.yaml` usando el flujo autenticado de descarga de dependencias del proyecto.
- Mantener sin cambios el comportamiento productivo de la aplicación y los contratos de las pruebas existentes.

## Capabilities

### New Capabilities

- Ninguna. Este cambio corresponde a herramientas de desarrollo y no introduce comportamiento funcional nuevo.

### Modified Capabilities

- Ninguna. No existen requisitos funcionales persistentes que cambien; por ello el cambio declara `skip_specs: true`.

## Impact

- Archivos de configuración: `package.json`, `tsconfig.json`, configuración de Vitest y eliminación de configuraciones de Jest.
- Pruebas TypeScript bajo `tests/`, incluyendo las pruebas de composición, smoke y E2E.
- Dependencias y resolución reproducible de paquetes en `pnpm-lock.yaml`.
- Comandos de desarrollo `pnpm test`, `pnpm test:watch` y `pnpm test:e2e`.
- No se modifican endpoints, contratos HTTP, persistencia ni comportamiento de producción.
