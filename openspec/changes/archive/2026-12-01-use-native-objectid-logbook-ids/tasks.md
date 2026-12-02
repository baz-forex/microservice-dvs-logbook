# Tasks

## 1. Validación del contrato de identificadores

- [x] 1.1 Aplicar validación estricta de 24 caracteres hexadecimales al `id` del registro interno y al `idBitacora` de consulta, conservando respuestas HTTP 400 para timestamps y formatos inválidos; verificar con pruebas de DTO y casos de uso.
- [x] 1.2 Actualizar los casos de uso para rechazar identificadores no ObjectId antes de invocar persistencia y conservar la semántica 201/409/404; verificar con `tests/logbook-use-cases.test.ts` y pruebas de errores HTTP.
- [x] 1.3 Actualizar la documentación del contrato de Bitácora para distinguir el formato TO-BE ObjectId de la evidencia AS-IS legacy, dejando explícito que no existe compatibilidad de lectura; verificar que no se documenten valores sensibles ni datos reales.

## 2. Mapper y persistencia BSON

- [x] 2.1 Cambiar la representación de infraestructura de `_id` a `ObjectId`, convirtiendo el string hexadecimal validado al persistir y serializando `ObjectId` a hexadecimal al reconstruir el evento; verificar round-trip y rechazo de `_id` string en `tests/logbook-mapper.test.ts`.
- [x] 2.2 Adaptar la inserción y la búsqueda individual para consultar igualdad con `ObjectId`, conservar el conflicto de clave duplicada y excluir consultas con identificadores inválidos; verificar llamadas BSON y errores en `tests/logbook-persistence.test.ts`.
- [x] 2.3 Construir filtros de fecha con límites ObjectId de inicio inclusivo y día siguiente exclusivo, agregar condición explícita de tipo `objectId` y conservar orden descendente; verificar filtros con documentos nativos y legacy en `tests/logbook-persistence.test.ts`.

## 3. Contrato HTTP y fixtures

- [x] 3.1 Actualizar fixtures de registro, respuestas y rutas para usar ObjectId hexadecimales válidos, incluyendo la respuesta HTTP como string; verificar `tests/http.test.ts`, `tests/logbook-response.mapper.test.ts` y `tests/http-logger.test.ts`.
- [x] 3.2 Agregar pruebas HTTP para rechazar timestamps/IDs inválidos, no consultar documentos legacy y devolver 404 para un ObjectId válido inexistente; verificar que guards y envelope `Portal-Divisas` permanezcan sin cambios.
- [x] 3.3 Agregar pruebas que combinen documentos `_id` ObjectId y string y confirmen que solo los ObjectId aparecen en consultas filtradas; verificar que ningún test escriba o transforme datos legacy.

## 4. Verificación del cambio

- [x] 4.1 Ejecutar `pnpm lint`, `pnpm architecture` y `pnpm test`; verificar validación, separación DDD, contrato HTTP y persistencia en memoria.
- [x] 4.2 Revisar el diff para confirmar que no haya cambios en Java legacy, migraciones, backfill, índices, validadores, colecciones ni escrituras contra MongoDB local; verificar con `git diff` y una búsqueda de operaciones de migración.
