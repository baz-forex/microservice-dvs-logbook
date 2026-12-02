# Design

## Context

El endpoint interno actual recibe un DTO con `id`, `moduleId`, `action`,
`description`, estados en inglés y `correlationId`. El controlador deriva
`idUsuario` desde `consumerId`, mientras el dominio exige que el evento ya
tenga identificador antes de llegar a persistencia. El middleware global ya
inicializa `express-correlation-id` y deja disponible la correlación para los
handlers.

El cambio es rompiente para consumidores del endpoint y modifica la forma del
documento de registro, pero no debe alterar las rutas de consulta ni el
bounded context de `catalogs`.

## Goals / Non-Goals

**Goals:**

- Exponer el nuevo contrato externo con nombres funcionales en español.
- Mantener modelos y nombres internos en inglés mediante mappers explícitos.
- Generar `_id` en la inserción de MongoDB/DocumentDB y devolverlo como string
  hexadecimal.
- Obtener la correlación exclusivamente del contexto de solicitud.
- Mantener `409` mediante unicidad por `consumerId` y `claveIdempotencia`.
- Conservar validaciones, redacción, envelope y controles de autorización.

**Non-Goals:**

- No aceptar simultáneamente los nombres legacy retirados.
- No usar `idUsuario` para autorizar consumidores.
- No usar `consumerId` como identidad funcional del evento.
- No modificar rutas de consulta, respuestas legacy de lectura ni `catalogs`.
- No crear una colección de idempotencia separada.
- No migrar ni reescribir eventos históricos.

## Decisions

### 1. Mapper de contrato externo a comando interno

El DTO de presentación declarará `claveIdempotencia`, `idUsuario`,
`idModulo`, `tipoAccion`, `descripcion`, `nombre`, `apellidoPaterno`,
`apellidoMaterno`, `datosAnteriores` y `datosActuales`. El controlador
traducirá esos nombres al comando interno:

| Contrato externo | Modelo interno |
|---|---|
| `idModulo` | `moduleId` |
| `tipoAccion` | `action` |
| `descripcion` | `description` |
| `datosAnteriores` | `previousState` |
| `datosActuales` | `currentState` |
| `idUsuario` | `identity.userId` |

`nombre`, `apellidoPaterno` y `apellidoMaterno` se mapearán a los campos de
identidad internos. Los nombres de código permanecerán en inglés; la frontera
HTTP conservará el contrato explícito en español.

Se rechazarán mediante whitelist los nombres legacy y cualquier
`correlationId` o `id` enviado por el consumidor.

### 2. Separar autorización técnica de identidad funcional

El guard continuará resolviendo y autorizando `consumerId` contra la allowlist.
El caso de uso recibirá dos conceptos separados:

- identidad funcional: `idUsuario` y sus nombres, proveniente del payload;
- contexto técnico: `consumerId`, usado para autorización e idempotencia.

El contexto técnico no reemplazará ni modificará `idUsuario`. Los valores de
`consumerId` no se incluirán en logs, métricas, trazas ni respuestas.

### 3. Generación de correlación

El controlador obtendrá `correlator.getId()` después de los guards y lo
propagará al comando interno. El DTO no declarará `correlationId`, por lo que
un valor enviado en el body será rechazado. El middleware global sigue siendo
responsable de conservar la cabecera entrante o generar el identificador de
la solicitud.

Si el contexto no contiene una correlación pese a que el middleware fue
ejecutado, el flujo no debe inventar una correlación desde el body; debe
fallar de forma controlada antes de persistir.

### 4. Generación de `_id` en persistencia

El dominio y el comando de registro dejarán de requerir un `id` de entrada. El
mapper de inserción construirá el documento sin `_id`, permitiendo que
MongoDB/DocumentDB genere el `ObjectId`. Después de `insertOne`, el adaptador
de persistencia devolverá `insertedId.toHexString()` para la respuesta `201`.

El mapper de lectura continuará reconstruyendo el identificador público desde
un `_id` BSON `ObjectId`. El adaptador en memoria generará identificadores
equivalentes para mantener el mismo contrato en pruebas sin base externa.

Alternativa descartada: generar el `ObjectId` en el controlador o caso de uso,
porque contradice el requisito de que la base de datos sea la autoridad del
identificador y vuelve a acoplar la aplicación a detalles de persistencia.

### 5. Idempotencia por consumidor con metadato interno

El documento persistido incluirá dos campos técnicos no expuestos:

- `consumerId`, obtenido sólo después de autorización;
- `claveIdempotencia`, proveniente del payload y validada.

Se creará un índice único compuesto sobre ambos campos. La inserción mapeará un
error de clave duplicada a `DuplicateAuditEventError`, conservando la respuesta
HTTP `409`. La identidad funcional permanecerá en `idUsuario`, no en
`consumerId`.

La operación de inserción debe distinguir un conflicto de idempotencia de
otras fallas de persistencia. La restricción única debe aplicarse en
MongoDB/DocumentDB y representarse también en el adaptador en memoria para
que las pruebas conserven la semántica.

Alternativa descartada: una unicidad global de `claveIdempotencia`, porque
consumidores independientes podrían usar claves iguales legítimamente.
Alternativa descartada: deduplicar por una combinación de campos funcionales,
porque eventos legítimamente iguales podrían confundirse.

### 6. Conservación de contrato y observabilidad

El endpoint seguirá respondiendo `201` con el envelope corporativo y el
identificador público. Se conservarán `400`, `401`, `403`, `409`, `500` y
`503` según la matriz vigente. Los logs sólo incluirán operación, resultado,
latencia y correlación; nunca se serializarán cuerpos, `consumerId`,
`idUsuario`, nombres, claves de idempotencia ni credenciales.

## Risks / Trade-offs

- **[Cambio rompiente para consumidores]** -> publicar el nuevo contrato,
  migrar consumidores antes del despliegue y rechazar explícitamente nombres
  retirados para detectar usos no migrados.
- **[Índice compuesto sobre datos existentes]** -> revisar duplicados antes de
  habilitar el índice y desplegarlo de forma controlada; no hacer backfill
  automático en este cambio.
- **[Metadato técnico adicional en documentos]** -> ocultarlo en mappers de
  respuesta y observabilidad, y limitar su uso a autorización/idempotencia.
- **[Reintentos concurrentes]** -> confiar en la restricción única de la base y
  convertir sólo el error de clave duplicada en `409`.
- **[Diferencias MongoDB/DocumentDB]** -> probar la creación/uso del índice y
  la forma de `insertedId` en ambos engines antes del cutover.
- **[Correlación ausente por configuración incorrecta del middleware]** ->
  rechazar de forma segura y medir el fallo sin aceptar una correlación
  enviada por el consumidor.

## Migration Plan

1. Actualizar el contrato OpenAPI/Swagger y comunicar el payload rompiente a
   los consumidores autorizados.
2. Validar en modo controlado la ausencia de duplicados para el índice
   compuesto `consumerId + claveIdempotencia`, sin modificar datos históricos.
3. Desplegar la versión que acepta sólo el nuevo payload y crea nuevas
   escrituras con `_id` generado por la base.
4. Ejecutar pruebas HTTP, persistencia, seguridad, concurrencia,
   correlación y compatibilidad MongoDB/DocumentDB.
5. Observar `201`, `409`, `400`, latencia, errores y correlación por
   `requestId`/`traceId`, sin registrar valores sensibles.
6. Ante incumplimiento, revertir routing/configuración a la versión anterior;
   no borrar eventos ni intentar convertir documentos históricos.
