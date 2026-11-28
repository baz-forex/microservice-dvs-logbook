# Tasks

## 1. Configuración del runner y dependencias

- [x] 1.1 Actualizar `package.json` para reemplazar `jest`, `ts-jest` y `@types/jest` por `vitest` y `@vitest/coverage-v8`, manteniendo los comandos `test`, `test:watch` y `test:e2e`; verificar que el manifiesto no conserve dependencias ni comandos directos de Jest.
- [x] 1.2 Crear `vitest.config.ts` con entorno Node, globals, descubrimiento de `tests/**/*.test.ts` y cobertura equivalente; eliminar `jest.config.js` y `tests/e2e/jest.config.js`; verificar que la configuración raíz cubra las suites normales y que el filtro E2E pueda apuntar a `tests/e2e`.
- [x] 1.3 Actualizar `tsconfig.json` para usar `vitest/globals` y regenerar `pnpm-lock.yaml` mediante `./downloadeps.sh`; verificar con `pnpm exec vitest --version` que Vitest esté disponible y con `pnpm install --frozen-lockfile` que el lockfile sea reproducible.
- [x] 1.4 Agregar `@swc/core` y configurar una transformación previa de TypeScript con decoradores legacy y metadatos para conservar la compatibilidad de NestJS con Vitest; verificar que las pruebas HTTP y de contrato mantengan sus respuestas esperadas.

## 2. Migración de las suites existentes

- [x] 2.1 Reemplazar `jest.fn()` por `vi.fn()` en `tests/composition.test.ts` y `jest.spyOn()` por `vi.spyOn()` en `tests/smoke.test.ts`, conservando las verificaciones sobre llamadas y restauración; verificar ejecutando ambas suites con Vitest.
- [x] 2.2 Revisar las 13 suites bajo `tests/` para eliminar referencias residuales a Jest sin alterar escenarios ni contratos; verificar ejecutando `pnpm test` y confirmando que las pruebas condicionadas por `GATEWAY_BASE_URL` mantengan su comportamiento.

## 3. Verificación integrada

- [x] 3.1 Ejecutar `pnpm type-check` y corregir cualquier incompatibilidad de tipos causada por los globals de Vitest; verificar que el comando finalice correctamente.
- [x] 3.2 Ejecutar `pnpm test:e2e` usando el filtro de Vitest para `tests/e2e`; verificar que la suite pase o quede omitida únicamente cuando `GATEWAY_BASE_URL` no esté configurado.
- [x] 3.3 Ejecutar `pnpm lint` y `pnpm build`; verificar que lint y compilación finalicen correctamente sin introducir cambios en el comportamiento productivo.
