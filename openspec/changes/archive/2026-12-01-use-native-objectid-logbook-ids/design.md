# Design

## Context

La persistencia de `logbook` representa actualmente `_id` como `string` y
utiliza el mismo valor para registrar, consultar por identificador, ordenar y
construir rangos de fecha. El cambio se limita a nuevos eventos; la colección
puede continuar conteniendo documentos legacy con `_id` string, pero esos
documentos no forman parte del comportamiento soportado por esta
implementación.

La frontera de aplicación y HTTP conservará `id: string` para transportar el
valor hexadecimal. La representación BSON `ObjectId` quedará encapsulada en
infraestructura, respetando la separación de capas del módulo.

## Goals / Non-Goals

**Goals:**

- Validar identificadores como hexadecimal ObjectId de 24 caracteres antes de
  crear o consultar eventos.
- Persistir y consultar `_id` usando el tipo BSON `ObjectId`.
- Excluir explícitamente `_id` string de las consultas filtradas.
- Mantener el envelope y la serialización HTTP existentes, devolviendo el
  ObjectId como string hexadecimal.
- Probar registro válido, rechazo de timestamps, duplicados, consulta
  individual y filtros con documentos mixtos.

**Non-Goals:**

- Migrar, renombrar, borrar o actualizar documentos legacy.
- Dar soporte de lectura a identificadores timestamp o documentos `_id` string.
- Modificar Java legacy, consumidores externos o referencias `idBitacora*`.
- Crear índices, validadores MongoDB, nuevas colecciones o dual-write.

## Decisions

### 1. Mantener string en las fronteras y ObjectId en infraestructura

El dominio, los casos de uso y las respuestas HTTP continuarán usando strings
hexadecimales para no exponer clases BSON. El mapper de infraestructura
convertirá el string validado a `ObjectId` al construir el documento y usará
`toHexString()` al reconstruir el evento.

**Alternativas consideradas:**

- Propagar `ObjectId` al dominio y al controller: descartado porque filtraría
  una dependencia de infraestructura hacia capas internas y cambiaría el
  contrato HTTP.
- Mantener `_id` como string hexadecimal: descartado porque seguiría
  persistiendo la llave primaria como BSON string.

### 2. Validar el formato hexadecimal estricto

La validación aceptará únicamente 24 caracteres hexadecimales. No se aceptarán
timestamps, strings de 12 caracteres ni otras formas que algunos helpers del
driver puedan considerar convertibles. La validación debe ocurrir en el DTO
para errores HTTP y en el caso de uso para proteger llamadas directas.

**Alternativas consideradas:**

- Confiar únicamente en `ObjectId.isValid`: descartado porque puede aceptar
  representaciones adicionales que no forman parte del contrato acordado.
- Generar automáticamente un ID ignorando `body.id`: descartado porque `id`
  conserva la semántica actual de idempotencia del endpoint.

### 3. Restringir la consulta por tipo BSON

`findByFilters` agregará una condición explícita para que `_id` sea
`objectId`. Los rangos de fecha usarán un límite inferior inclusivo para el
inicio del día y un límite superior exclusivo para el día siguiente, ambos
convertidos a ObjectId mediante el timestamp BSON. La igualdad por
identificador convertirá el parámetro validado a ObjectId antes de consultar.

**Alternativas consideradas:**

- Mantener rangos string y filtrar después en memoria: descartado porque
  permitiría que documentos legacy afecten resultados, ordenamiento y uso de
  recursos.
- Consultar `_id` sin condición de tipo: descartado porque la colección local
  ya contiene ambos tipos BSON.

### 4. No crear una migración de datos

El despliegue no modificará documentos existentes. Los filtros excluirán
documentos legacy y un identificador timestamp será inválido para la consulta
individual. Esta decisión evita cambiar referencias de otros bounded contexts y
mantiene el alcance en nuevos registros.

**Alternativas consideradas:**

- Reemplazar cada `_id` string mediante una colección temporal o copia:
  descartado por requerir backfill, actualización de referencias y aprobación
  de datos.
- Leer ambos tipos durante una transición: descartado por decisión explícita
  de no dar soporte a legacy.

## Risks / Trade-offs

- **[Los documentos legacy dejan de ser consultables por estos endpoints]** ->
  documentar el comportamiento como breaking change y responder `400` para
  identificadores no ObjectId.
- **[La colección queda con tipos mixtos]** -> aplicar una condición BSON
  explícita en cada consulta de eventos.
- **[ObjectId codifica tiempo con precisión de segundos]** -> usar límites de
  día completos y aceptar que el orden nativo no representa milisegundos.
- **[Un rollback al código anterior no leerá nuevos `_id` ObjectId]** ->
  considerar el despliegue irreversible respecto a los nuevos registros y
  conservar el código nuevo para consultar los datos creados después del
  cambio; no borrar datos durante rollback.
- **[Consumidores que envíen timestamps recibirán 400]** -> actualizar el
  contrato y fixtures del endpoint antes de habilitar nuevos consumidores.

## Migration Plan

1. Actualizar validación, mapper, filtros, consultas por ID y pruebas.
2. Verificar `pnpm lint`, `pnpm architecture` y `pnpm test`.
3. Desplegar el cambio sin modificar la colección ni sus índices.
4. Confirmar que nuevos registros generan `_id` BSON `ObjectId` y que los
   documentos string quedan excluidos.
5. Si el despliegue debe revertirse, hacerlo por routing/configuración sin
   borrar datos; los nuevos registros ObjectId requieren volver a ejecutar la
   versión compatible con este cambio.
