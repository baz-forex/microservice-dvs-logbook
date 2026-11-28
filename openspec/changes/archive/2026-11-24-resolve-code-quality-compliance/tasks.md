# Tasks

## 1. Nombres internos del controlador

- [x] 1.1 Renombrar los handlers internos de `CatalogsController` a nombres en inglés y actualizar sus referencias en pruebas, conservando decorators, rutas y casing legacy; verificar con `pnpm type-check`.
- [x] 1.2 Agregar o ajustar una prueba de regresión que confirme que el renombrado conserva las 14 operaciones Swagger/HTTP y los metadatos de cifrado; verificar con `pnpm exec vitest run tests/http.test.ts tests/catalog-security.test.ts`.

## 2. Tipificación y reutilización de persistencia

- [x] 2.1 Definir tipos explícitos para documentos, filtros, ordenamientos, pipelines y colecciones usados por los adaptadores de catálogos; verificar que no se agreguen nuevos `any` en `src/modules/catalogs/infrastructure/`.
- [x] 2.2 Extraer mediante composición la lógica común de consultas, mapeo y operaciones de divisa, manteniendo separados los resolvers y ciclos de vida de MongoDB y DocumentDB; verificar con las pruebas de mapper, aplicación y composición.
- [x] 2.3 Migrar `MongoCatalogRepository` y `DocumentDbCatalogRepository` al soporte tipado sin cambiar filtros, ordenamientos, proyecciones, compensación ni semántica de escritura; verificar con `pnpm lint`, `pnpm architecture` y `pnpm exec vitest run tests/mapper.test.ts tests/application.test.ts tests/composition.test.ts`.

## 3. Higiene de salidas generadas

- [x] 3.1 Agregar `dist-tools/` a `.gitignore` y retirar del control de versiones sus archivos JavaScript generados, sin editar manualmente su contenido; verificar que `git ls-files 'dist-tools/**'` no devuelva resultados.
- [x] 3.2 Confirmar que `pnpm build:tools` continúa generando las herramientas requeridas fuera del control de versiones y que el árbol de Git no incorpora sus salidas; verificar con `pnpm build:tools` y `git status --short`.

## 4. Verificación integrada y contrato

- [x] 4.1 Ejecutar la suite completa y comprobar que permanecen los contratos Java/Bruno, el envelope `Portal-Divisas`, el casing de rutas, la seguridad y la arquitectura; verificar con `pnpm test`.
- [x] 4.2 Ejecutar `pnpm test:contract` cuando la colección Bruno externa esté disponible y conservar como evidencia el resultado de las 14 operaciones; si faltan dependencias externas, documentar la omisión sin introducir fixtures reales.
- [x] 4.3 Validar el cambio OpenSpec y la calidad final del diff, sin artefactos generados versionados ni cambios contractuales; verificar con `openspec validate "resolve-code-quality-compliance" --type change --strict`, `git diff --check` y `git status --short`.

## Workflow follow-up

- Archivar el cambio únicamente después de revisar y aprobar la implementación.
- Ejecutar la verificación OpenSpec del cambio antes de archivarlo.
