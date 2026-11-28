# Design

## Context

El motor se fija actualmente en `src/app.module.ts` como `mongodb`. `CatalogsModule` ya contiene tres ramas de composición: repositorio en memoria, repositorio MongoDB directo mediante `MongoClient` y repositorio DocumentDB mediante `DocumentDBModule`.

El paquete corporativo instalado es `@gs/documentdb@0.1.1`. Su API expone `DocumentDBModule.forRootAsync(dbName?, connectionName?, dbCredentialsSecretName?)`; cuando se invoca sin argumentos, carga sus variables corporativas desde ambiente, obtiene credenciales y partes del certificado desde AWS Secrets Manager y crea la conexión Mongoose TLS.

## Goals / Non-Goals

**Goals:**

- Seleccionar un único motor activo por ejecución mediante ambiente.
- Validar la configuración necesaria para el motor seleccionado antes de iniciar el servicio.
- Mantener la composición actual de repositorios y el comportamiento de `USE_IN_MEMORY`.
- Usar `DocumentDBModule` sin duplicar ni renombrar su configuración corporativa.
- Mantener los contratos HTTP, colecciones y operaciones de catálogo sin cambios.

**Non-Goals:**

- Conectar MongoDB y DocumentDB simultáneamente.
- Implementar failover automático, replicación o migración de datos.
- Sustituir `@gs/documentdb` por otro cliente.
- Cambiar el modelo de documentos o las consultas del catálogo.

## Decisions

### 1. La selección será parte de `AppConfig`

Se añadirá un tipo de motor (`mongodb` | `documentdb`) y una propiedad `databaseEngine` a la configuración central. La variable de ambiente tendrá un valor predeterminado `mongodb` para conservar el comportamiento actual; cualquier otro valor se rechazará.

Se eligió esta opción sobre mantener una constante en `app.module.ts` porque permite que la misma validación y decisión sean consumidas por el composition root y `CatalogsModule`.

### 2. La validación será condicional al motor activo

`loadConfig` validará:

- MongoDB: `MONGO_URI` y `CATALOGS_DB`.
- DocumentDB: `DOCUMENT_DB_DATABASE`, `DOCUMENT_DB_CONNECTION_ATTEMPTS`, `DOCUMENT_DB_CONNECTION_TIMEOUT`, `DOCUMENT_DB_CERTIFICATED_NAME`, `DOCUMENT_DB_CREDENTIALS_SECRET` y `DOCUMENT_DB_URI`.

`USE_IN_MEMORY=true` o `NODE_ENV=test` conservará la excepción existente y evitará exigir una conexión externa.

No se crearán alias como `DATABASE_URI` o `DATABASE_NAME`; MongoDB y DocumentDB conservarán sus nombres de ambiente actuales.

### 3. DocumentDB usará el módulo corporativo con configuración implícita

La rama DocumentDB invocará `DocumentDBModule.forRootAsync()` sin argumentos y conservará el token de conexión por defecto para construir `DocumentDbCatalogRepository`.

Esto evita pasar `CATALOGS_DB` o copiar variables a opciones internas. El paquete leerá `DOCUMENT_DB_DATABASE`, `DOCUMENT_DB_URI`, `DOCUMENT_DB_CREDENTIALS_SECRET`, los parámetros de conexión y sus valores auxiliares (`TEMP_FILES_PATH` y `AWS_REGION`).

La versión verificada del paquete no consume `DOCUMENT_DB_CERTIFICATED_NAME` durante la creación runtime: obtiene `certificateParts` del secreto de AWS y escribe el PEM en `TEMP_FILES_PATH`. La variable se conservará en el contrato de ambiente y en la validación corporativa solicitada, pero no se tratará como una ruta efectiva distinta al comportamiento del paquete.

### 4. La selección seguirá resolviendo un solo repositorio

`CatalogsModule` conservará una sola provisión de `CATALOG_REPOSITORY`:

```text
USE_IN_MEMORY
    |
    +--> InMemoryCatalogRepository
    |
    `--> databaseEngine
            +--> mongodb    -> MongoCatalogRepository
            `--> documentdb -> DocumentDbCatalogRepository
```

No se modificará el puerto de dominio `CatalogRepository`, por lo que los casos de uso no conocerán el proveedor elegido.

### 5. Las pruebas cubrirán configuración y composición, no una infraestructura externa

Se ampliarán las pruebas unitarias de `loadConfig` para valores por defecto, selección de cada motor, variables faltantes y valores inválidos. Se añadirán pruebas de composición con dobles/mocks de MongoDB y DocumentDB para demostrar que solo se registra el repositorio seleccionado.

La conexión real a DocumentDB requiere AWS Secrets Manager, certificados y red corporativa; no se simulará como una prueba local de proveedor.

## Risks / Trade-offs

- **[Riesgo]** La configuración DocumentDB puede ser válida en la aplicación pero fallar al obtener secretos, certificado o red. → Mantener el error original del módulo corporativo y documentar que la validación unitaria no sustituye una prueba contra AWS DocumentDB.
- **[Riesgo]** `DOCUMENT_DB_CERTIFICATED_NAME` no es consumida por `@gs/documentdb@0.1.1`. → Mantenerla documentada y validada por compatibilidad corporativa, pero seguir el flujo real del paquete basado en `certificateParts` y `TEMP_FILES_PATH`.
- **[Riesgo]** Hacer obligatorio `MONGO_URI`/`CATALOGS_DB` podría afectar pruebas o entornos que dependían de la configuración incompleta. → Eximir `USE_IN_MEMORY` y `NODE_ENV=test`, y actualizar los fixtures de configuración explícitamente.
- **[Trade-off]** MongoDB usa `MongoClient` directo mientras DocumentDB usa Mongoose a través del paquete corporativo. → Conservar ambos adaptadores detrás del mismo puerto de dominio para evitar una migración de persistencia innecesaria.

## Migration Plan

1. Añadir la selección y validación al objeto de configuración.
2. Sustituir el motor fijo del módulo raíz por la configuración validada.
3. Ajustar la rama DocumentDB para usar `DocumentDBModule.forRootAsync()` con el contrato corporativo.
4. Actualizar `.env` y `.env.example`.
5. Ejecutar type-check, lint, pruebas y build.
6. Para rollback, eliminar o desactivar la variable de selección para volver al valor predeterminado MongoDB, o revertir el cambio de composición sin migración de datos.
