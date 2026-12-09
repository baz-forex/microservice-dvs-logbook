# Tasks

## 1. Documentar headers corporativos por operación

- [x] 1.1 Añadir los parámetros `token` y `x-id-acceso` configurados a cada operación Logbook del documento OpenAPI generado, sin duplicar parámetros existentes y conservando esquemas de seguridad; ampliar `tests/http.test.ts` para verificar nombres configurables, `required: true` y seguridad conservada, y comprobarlo con `pnpm exec vitest run tests/http.test.ts`.
- [x] 1.2 Verificar el cambio completo con `pnpm lint && pnpm architecture && pnpm test`, y comprobar que Swagger muestra ambos headers como campos requeridos por operación sin exponer valores de credenciales.
