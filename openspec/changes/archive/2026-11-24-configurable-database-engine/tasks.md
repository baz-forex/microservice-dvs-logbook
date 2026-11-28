# Tasks

## 1. Configuración y contrato de ambiente

- [x] 1.1 Extender `AppConfig` y `loadConfig` con el motor `mongodb|documentdb`, valor predeterminado MongoDB y rechazo explícito de valores no soportados; verificar con pruebas unitarias los valores por defecto, ambos motores y el error de selección inválida.
- [x] 1.2 Implementar validación condicional de `MONGO_URI`/`CATALOGS_DB` y de las seis variables corporativas `DOCUMENT_DB_*`, manteniendo la excepción de `USE_IN_MEMORY` y `NODE_ENV=test`; verificar variables faltantes y que cada motor no exija la configuración del otro.
- [x] 1.3 Actualizar `.env` y `.env.example` con la variable de selección y los bloques de configuración de MongoDB/DocumentDB, sin introducir alias para las variables corporativas; verificar que los nombres coincidan con la especificación y el paquete `@gs/documentdb`.

## 2. Composición de persistencia

- [x] 2.1 Sustituir el motor fijo de `src/app.module.ts` por la configuración validada y ajustar `CatalogsModule` para conservar una única provisión de `CATALOG_REPOSITORY`; verificar mediante pruebas de composición que `mongodb`, `documentdb` e in-memory seleccionan ramas exclusivas.
- [x] 2.2 Cambiar la rama DocumentDB para invocar `DocumentDBModule.forRootAsync()` usando su configuración corporativa implícita y conservar el token de conexión por defecto del paquete; verificar con mocks que el repositorio DocumentDB recibe la conexión y que MongoDB no se registra en esa rama.
- [x] 2.3 Mantener `MongoCatalogRepository` y `DocumentDbCatalogRepository` detrás del mismo puerto de dominio, sin modificar colecciones ni casos de uso; verificar con las pruebas existentes de aplicación, mappers y repositorios que los contratos de catálogo permanecen sin cambios.

## 3. Verificación integrada

- [x] 3.1 Ejecutar `pnpm type-check` y corregir incompatibilidades de tipos introducidas por la configuración y la composición; verificar que el comando finalice correctamente.
- [x] 3.2 Ejecutar `pnpm lint`, `pnpm test` y `pnpm build`; verificar que lint, pruebas unitarias y compilación finalicen correctamente.
- [x] 3.3 Revisar y documentar la validación pendiente contra un entorno real de AWS DocumentDB, incluyendo AWS Secrets Manager, certificados y red corporativa; verificar que no se declare conectividad real sin esas credenciales y evidencia.
