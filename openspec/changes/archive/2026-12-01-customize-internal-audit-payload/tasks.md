# Tasks

## 1. Contrato de presentación

- [x] 1.1 Actualizar el DTO del registro interno para aceptar `claveIdempotencia`, `idUsuario`, `idModulo`, `tipoAccion`, `descripcion`, los campos de identidad opcionales y `datosAnteriores`/`datosActuales`; verificar con la suite de validación que los campos obligatorios, límites y acciones permitidas se apliquen.
- [x] 1.2 Excluir `id`, `idCorrelacion` y todos los nombres legacy del DTO, y actualizar la documentación Swagger del endpoint; verificar que `ValidationPipe` rechace propiedades desconocidas con HTTP 400.
- [x] 1.3 Mapear el payload externo al comando interno en el controlador, tomar `consumerId` sólo del principal autorizado y obtener `idCorrelacion` mediante `correlator.getId()`; verificar con pruebas HTTP que `idUsuario` no sea reemplazado por `consumerId` y que la correlación del contexto se persista.

## 2. Dominio y aplicación

- [x] 2.1 Ajustar el modelo de identidad y el comando de registro para conservar `idUsuario`, nombres, `claveIdempotencia` y correlación sin exigir un `id` de entrada; verificar invariantes y límites con pruebas unitarias del dominio.
- [x] 2.2 Eliminar la validación de `id` recibido y mantener la validación de acciones, módulo, textos, documentos y correlación generada; verificar que los payloads válidos lleguen al puerto de persistencia sin identificador primario.
- [x] 2.3 Propagar el contexto técnico `consumerId` separado de la identidad funcional y conservar el mapeo de errores de duplicado a `DuplicateAuditEventError`; verificar con pruebas de casos de uso que una clave repetida produzca conflicto y que una clave nueva continúe al registro.

## 3. Persistencia e idempotencia

- [x] 3.1 Separar el tipo de documento de inserción del tipo de documento leído para omitir `_id` en nuevas escrituras y devolver el `insertedId` generado por MongoDB/DocumentDB como hexadecimal; verificar round-trip y respuesta del identificador con pruebas de mapper/persistencia.
- [x] 3.2 Persistir `consumerId` y `claveIdempotencia` como metadatos técnicos no expuestos, conservar los campos BSON de la bitácora y crear el índice único compuesto correspondiente; verificar que los mappers de consulta y respuesta no filtren el metadato.
- [x] 3.3 Convertir únicamente los errores de clave duplicada del índice compuesto en `DuplicateAuditEventError`, manteniendo el tratamiento de fallas de persistencia; verificar concurrencia y respuesta HTTP 409 para el mismo consumidor y clave.
- [x] 3.4 Actualizar el adaptador en memoria para generar identificadores equivalentes y aplicar unicidad por consumidor y clave; verificar que las pruebas no dependan de una base externa y que consumidores distintos puedan reutilizar la misma clave.

## 4. Seguridad y contrato operativo

- [x] 4.1 Actualizar la matriz de seguridad y el contrato de Bitácora para documentar que `consumerId` autoriza y delimita idempotencia, mientras `idUsuario` proviene del payload; verificar que no queden reglas contradictorias sobre identidad sustituta.
- [x] 4.2 Actualizar README, ejemplos y documentación Swagger para reflejar el payload rompiente, la correlación automática, el `_id` generado y la respuesta 409; verificar que los ejemplos no incluyan campos retirados ni valores sensibles.
- [x] 4.3 Revisar logs, métricas y trazas del registro para que redacten `consumerId`, `idUsuario`, nombres, `claveIdempotencia`, cuerpos y credenciales, conservando sólo metadatos correlacionables; verificarlo con las pruebas de redacción y logger.

## 5. Integración y regresión

- [x] 5.1 Actualizar las pruebas HTTP del endpoint para cubrir 201 con `_id` generado, correlación automática, nombres funcionales, documentos, rechazo de campos legacy y 400 por `idCorrelacion` enviado; verificar envelope y códigos `Portal-Divisas`.
- [x] 5.2 Agregar pruebas HTTP de idempotencia para 409 con la misma combinación `consumerId + claveIdempotencia` y 201 con la misma clave para consumidores distintos; verificar que no existan escrituras duplicadas en el primer caso.
- [x] 5.3 Ejecutar `pnpm lint`, `pnpm architecture` y `pnpm test`; verificar validación de dependencias, límites de arquitectura y regresión de consultas de Bitácora y del módulo `catalogs`.
- [x] 5.4 Validar el índice y la inserción generada contra los engines configurados de MongoDB y DocumentDB, sin modificar datos históricos; verificar evidencia de compatibilidad o abrir un gate antes del despliegue.

## Workflow follow-up

- Archivar el cambio sólo después de revisar la implementación y actualizar las especificaciones principales cuando corresponda.
- Ejecutar el despliegue de consumidores y el cutover mediante routing/configuración con rollback probado.
