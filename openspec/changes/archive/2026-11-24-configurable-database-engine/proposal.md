# Proposal

## Why

Este proyecto se utilizará como plantilla para otros microservicios, pero actualmente el motor de persistencia está fijado en código y la configuración de DocumentDB no puede seleccionarse de forma uniforme. Se necesita elegir una única conexión activa por ejecución mediante variables de ambiente, manteniendo compatibilidad con MongoDB local y con el paquete corporativo `@gs/documentdb`.

## What Changes

- Añadir una variable de ambiente para seleccionar el motor activo: `mongodb` o `documentdb`.
- Centralizar la lectura y validación de la configuración del motor seleccionado.
- Mantener MongoDB configurable mediante `MONGO_URI` y `CATALOGS_DB`.
- Integrar AWS DocumentDB usando las variables corporativas existentes:
  `DOCUMENT_DB_DATABASE`, `DOCUMENT_DB_CONNECTION_ATTEMPTS`,
  `DOCUMENT_DB_CONNECTION_TIMEOUT`, `DOCUMENT_DB_CERTIFICATED_NAME`,
  `DOCUMENT_DB_CREDENTIALS_SECRET` y `DOCUMENT_DB_URI`.
- Activar `DocumentDBModule` mediante su contrato oficial, sin reemplazar las variables corporativas por nombres alternativos.
- Actualizar `.env` y `.env.example` con la selección del motor y la documentación de las variables aplicables.
- Mantener el repositorio en memoria para pruebas y desarrollo que lo solicite explícitamente.
- Añadir pruebas de configuración y composición para ambos motores, incluyendo valores inválidos y variables faltantes.

## Capabilities

### New Capabilities

- `database-connectivity`: Selección configurable de una conexión activa compatible con MongoDB o AWS DocumentDB.

### Modified Capabilities

- Ninguna.

## Impact

- Afecta `src/app.module.ts`, `src/config/config.ts` y la composición de `CatalogsModule`.
- Afecta los archivos `.env` y `.env.example`.
- Afecta las pruebas de configuración, composición de módulos y persistencia.
- No modifica endpoints, payloads HTTP, nombres de colecciones ni contratos funcionales del catálogo.
- Mantiene la dependencia corporativa existente `@gs/documentdb`; no incorpora un cliente alternativo para DocumentDB.
