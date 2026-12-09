# Tasks

## 1. Verificar los headers configurables en el OpenAPI real

- [x] 1.1 Conservar el documento creado en `createApplication`, usar esa misma
  instancia en `SwaggerModule.setup` y exponerla al resultado del helper;
  verificar que `pnpm type-check` pase y que los consumidores actuales de
  `createApplication` sigan usando `app` y `config` sin cambios.
- [x] 1.2 Actualizar `tests/http.test.ts` para crear la aplicación con nombres
  sintéticos alternativos de headers, inspeccionar el documento devuelto y
  verificar los nombres en `components.securitySchemes`, el requisito
  combinado de seguridad y `x-id-consumidor` requerido en cada operación
  Logbook; restaurar las variables de entorno aun si falla la prueba y ejecutar
  `pnpm exec vitest run tests/http.test.ts`.
- [x] 1.3 Ejecutar `pnpm type-check`, `pnpm architecture` y la prueba HTTP
  enfocada; verificar que no haya cambios en rutas, headers runtime ni
  credenciales y que el diff se limite a la cobertura y al acceso de prueba al
  documento generado.
