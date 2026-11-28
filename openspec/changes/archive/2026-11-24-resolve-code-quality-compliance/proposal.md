# Proposal

## Why

La validación de la sección 6 de `AGENTS.md` confirmó que el comportamiento
contractual funciona, pero quedan incumplimientos de convención y riesgos de
mantenibilidad: varios handlers internos usan nombres en español, los
repositorios contienen `any` y lógica duplicada, y existen salidas generadas
versionadas en `dist-tools/`. Es necesario corregirlos sin alterar las rutas,
payloads, códigos ni el envelope de `Portal-Divisas`.

## What Changes

- Renombrar a inglés los métodos internos de `CatalogsController`, manteniendo
  exactamente los decorators, rutas legacy y casing público.
- Sustituir los `any` evitables y extraer helpers tipados para reducir la
  duplicación y mejorar la legibilidad de los repositorios MongoDB y
  DocumentDB.
- Mantener los nombres JSON legacy (`id`, `descripcion`, `activo`, etc.) solo
  donde sean parte del contrato externo o del esquema persistido.
- Dejar `dist/` y `dist-tools/` como salidas generadas, retirar los artefactos
  compilados versionados de `dist-tools/` y actualizar las reglas de
  ignorados.
- Ampliar las pruebas para demostrar que el refactor no cambia el contrato
  Bruno/Java, el envelope, el casing de rutas ni la arquitectura.

## Capabilities

### New Capabilities

No aplica. El cambio es de refactorización, higiene de artefactos y tooling;
no introduce comportamiento funcional nuevo.

### Modified Capabilities

No aplica. No cambian requisitos funcionales ni el contrato HTTP.

## Impact

- `src/modules/catalogs/presentation/catalogs.controller.ts` y sus pruebas.
- `src/modules/catalogs/infrastructure/mongo.repository.ts`.
- `src/modules/catalogs/infrastructure/documentdb.repository.ts`.
- `.gitignore` y los artefactos compilados versionados bajo `dist-tools/`.
- Pruebas de TypeScript, contrato Bruno, arquitectura y compilación.
- No se modifican endpoints, métodos HTTP, nombres de propiedades JSON,
  respuestas `Portal-Divisas` ni dependencias externas.
