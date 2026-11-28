# Tasks

## 1. Dependencias y configuración

- [x] 1.1 Agregar `node-cache` como dependencia de runtime y actualizar `pnpm-lock.yaml` usando el flujo de dependencias obligatorio del repositorio; verificar que el lockfile resuelva la dependencia sin registrar credenciales.
- [x] 1.2 Extender `src/config/config.ts` con las opciones `serializer` de la referencia (`excludePrefixes`, `enableCircularCheck`, `excludeExtraneousValues` y `exposeDefaultValues`); verificar los valores mediante una prueba de configuración y `pnpm type-check`.

## 2. Providers transversales

- [x] 2.1 Implementar `CacheService` con TTL y periodo de limpieza de la referencia, métodos tipados `set`, `get` y `del`, y exportación desde la composición común; verificar almacenamiento, recuperación, eliminación y expiración con pruebas unitarias.
- [x] 2.2 Adaptar el filtro existente a `AllExceptionsFilter` conservando errores `HttpCustomException`, `CatalogsError`, errores HTTP desconocidos, sanitización, headers corporativos y envelope Portal-Divisas; verificar 400, 401, 403, 404 y 500 con pruebas unitarias sin publicar secretos.
- [x] 2.3 Implementar el interceptor de respuestas exitosas con folio de correlación, mensaje configurado, resultado condicional y compatibilidad con el envelope Portal-Divisas; verificar que no genere envelopes anidados y que preserve valores falsy conforme al contrato.
- [x] 2.4 Implementar el interceptor de serialización y su provider global usando `ConfigService` y las opciones configuradas; verificar exclusión de propiedades, valores por defecto y serialización de una respuesta cifrada.
- [x] 2.5 Verificar que las definiciones de filtro e interceptores usan los tokens globales de NestJS y que `CacheService` se resuelve desde la composición común mediante pruebas de providers.

## 3. Composición de aplicación y correlación

- [x] 3.1 Registrar filtro e interceptores globales en `AppModule` y `CacheService` una sola vez en la composición común, conservando HTTP, proxy, crypto y Mongoose sin duplicación; verificar metadatos de módulos y resolución de dependencias con la prueba de composición.
- [x] 3.2 Integrar `express-correlation-id` antes del procesamiento de rutas y conservar la propagación de `x-correlation-id` y `x-request-id`; verificar que el folio del envelope y los campos de métricas correspondan a la misma solicitud.
- [x] 3.3 Retirar el registro manual duplicado del filtro en `main.ts` sin eliminar el `ValidationPipe`, versionado, Swagger ni métricas; verificar la inicialización HTTP de la aplicación.

## 4. Migración de respuestas de catálogo

- [x] 4.1 Refactorizar `CatalogsController` para devolver datos de negocio o ausencia de resultado, eliminando el wrapper manual, sin cambiar rutas, casing, guards, métodos, códigos HTTP ni las 14 operaciones; verificar que no exista doble envelope en lecturas, actualización y registro.
- [x] 4.2 Mantener el cifrado de campos protegidos después del envolvimiento y serialización globales; verificar una lectura y un registro cifrados mediante pruebas HTTP con el envelope Portal-Divisas intacto.
- [x] 4.3 Confirmar que errores de validación, autorización, ausencia de resultados y errores inesperados continúan usando los códigos, mensajes, folios, headers y detalles públicos actuales; verificar la suite de filtro y la matriz HTTP negativa.

## 5. Migración de health y status

- [x] 5.1 Actualizar las pruebas de health y status para esperar el envelope global con `resultado: "Ok"` y `resultado: {}` respectivamente, sin agregar guards de catálogo; verificar las rutas versionadas con una prueba HTTP.
- [x] 5.2 Confirmar que health y status no reportan readiness de MongoDB, DocumentDB ni APIs externas al adoptar el envelope global; verificar que la prueba de salud continúe siendo independiente de credenciales y persistencia.

## 6. Validación integral

- [x] 6.1 Ejecutar `pnpm type-check`, `pnpm lint`, `pnpm architecture` y `pnpm test`; verificar que no haya dependencias desde el dominio hacia infraestructura y que todas las pruebas unitarias e HTTP pasen.
- [x] 6.2 Ejecutar `pnpm build`; verificar que la compilación de `src` produzca `dist` correctamente sin editar salidas generadas manualmente.
- [x] 6.3 Ejecutar `pnpm test:contract` cuando la colección Bruno externa esté disponible y verificar las 14 operaciones, casing, headers, estados y envelopes; si no está disponible, documentar la validación como pendiente sin incluir secretos.
