# Design

## Context

El proyecto tiene una configuración raíz de Jest basada en `ts-jest` y una segunda configuración para E2E. Las 13 suites bajo `tests/` usan las APIs globales `describe`, `it`, `test` y `expect`; únicamente `tests/composition.test.ts` y `tests/smoke.test.ts` usan APIs específicas de Jest (`jest.fn` y `jest.spyOn`). El chequeo de tipos se ejecuta por separado mediante TypeScript.

La migración debe conservar el entorno Node, el descubrimiento de pruebas, la ejecución E2E condicionada por `GATEWAY_BASE_URL` y los comandos públicos de pnpm. No debe modificar la aplicación ni sus contratos.

## Goals / Non-Goals

**Goals:**

- Ejecutar todas las pruebas TypeScript con Vitest.
- Mantener APIs globales de pruebas para evitar imports repetitivos en las suites existentes.
- Mantener comandos equivalentes para ejecución normal, modo watch y E2E.
- Conservar la selección de fuentes de cobertura de `src/` y la exclusión de `main.ts`.
- Mantener el chequeo estático independiente con `pnpm type-check`.

**Non-Goals:**

- Cambiar la lógica de producción, endpoints, repositorios o contratos.
- Incorporar nuevas suites, aserciones o escenarios de prueba.
- Migrar los scripts standalone compilados por `build:tools`; no dependen del runner Jest.

## Decisions

### Configuración única de Vitest

Se creará `vitest.config.ts` en la raíz con `defineConfig`, entorno `node`, `globals: true` e inclusión de `tests/**/*.test.ts`. El comando E2E filtrará `tests/e2e` mediante el CLI, por lo que se eliminará la configuración duplicada `tests/e2e/jest.config.js`.

**Alternativa considerada:** conservar una configuración separada para E2E. Se descarta porque no hay opciones específicas de Jest que requieran aislamiento y una sola configuración reduce duplicación.

### Compatibilidad de globals y tipos

Se habilitarán los globals de Vitest y se reemplazará `jest` por `vitest/globals` en `compilerOptions.types`. Esto conserva el estilo actual de las suites y proporciona tipos para `describe`, `expect`, `it`, `test` y `vi`.

**Alternativa considerada:** importar todas las APIs desde `vitest` en cada archivo. Se descarta para limitar cambios mecánicos en 13 suites; los imports explícitos podrían adoptarse posteriormente como una decisión independiente.

### Metadatos de decoradores de NestJS

Vitest transforma TypeScript con esbuild por defecto, pero esbuild no emite metadatos de decoradores. Como NestJS los necesita para inferir los DTO de parámetros como `@Body()`, se agregará `@swc/core` y un plugin `enforce: 'pre'` en `vitest.config.ts`. El plugin transformará los archivos TypeScript con decoradores legacy y `decoratorMetadata: true`, manteniendo módulos ES y mapas de fuente para que las suites conserven el comportamiento de `ts-jest`.

**Alternativa considerada:** agregar el tipo del DTO explícitamente en cada decorador de producción. Se descarta porque modifica archivos productivos y repite una solución específica del runner de pruebas.

### Migración de mocks

Los dos usos específicos de Jest se cambiarán a `vi.fn()` y `vi.spyOn()`. Se conservarán las llamadas existentes a `mock.calls` y `mockRestore`, que tienen equivalentes en los mocks de Vitest.

### Cobertura

La configuración usará el proveedor V8 de Vitest y trasladará los patrones actuales a `coverage.include` y `coverage.exclude`. Se agregará `@vitest/coverage-v8` como dependencia de desarrollo para que la cobertura sea explícita y reproducible, aunque la migración no agregará un nuevo script de cobertura.

### Dependencias y lockfile

Se eliminarán `jest`, `ts-jest` y `@types/jest`; se agregarán `vitest`, `@vitest/coverage-v8` y `@swc/core`. El lockfile se regenerará mediante `downloadeps.sh`, que autentica temporalmente contra CodeArtifact y restaura `.npmrc` al finalizar.

## Risks / Trade-offs

- **[Riesgo]** Vitest transforma TypeScript con una cadena distinta a `ts-jest` y puede descubrir diferencias de compilación en decoradores de NestJS. **Mitigación:** mantener `experimentalDecorators` y `emitDecoratorMetadata`, ejecutar `pnpm type-check`, las suites completas y el build.
- **[Riesgo]** El paralelismo predeterminado de Vitest puede exponer interferencias entre pruebas que modifican `process.env` o `process.stdout`. **Mitigación:** conservar el aislamiento/restauración existente, verificar toda la suite y ajustar el pool solo si la evidencia de ejecución lo requiere.
- **[Riesgo]** La cobertura V8 puede presentar métricas ligeramente distintas a Istanbul/Jest. **Mitigación:** preservar los mismos límites de inclusión/exclusión y tratar el cambio de proveedor como una diferencia de herramienta, no como una modificación funcional.

## Migration Plan

1. Actualizar dependencias, scripts y configuración de TypeScript.
2. Crear la configuración raíz de Vitest con la transformación SWC y retirar las configuraciones de Jest.
3. Migrar los dos usos de mocks específicos de Jest.
4. Regenerar `pnpm-lock.yaml` con `./downloadeps.sh`.
5. Ejecutar type-check, pruebas normales, E2E y build.
6. Si la migración falla, restaurar los archivos de configuración/dependencias del cambio y conservar el lockfile anterior hasta resolver la incompatibilidad.
