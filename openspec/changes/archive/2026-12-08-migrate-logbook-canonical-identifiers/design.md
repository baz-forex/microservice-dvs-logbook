# Design

> Registro histórico del cambio archivado. Las referencias al “runtime actual”
> describen el estado previo a esta migración, no el runtime vigente. Consulta
> `openspec/specs/logbook-audit/spec.md` para el comportamiento actual.

## Context

El runtime actual mezcla nombres contractuales y legacy. El guard de Bitácora
lee `consumerId`, la correlación de transporte usa `x-correlation-id` y la
persistencia utiliza `consumerId` como parte del índice de idempotencia. Los
cambios locales ya contienen parte del rename interno de `correlationId` a
`idCorrelacion`, pero todavía no existe una frontera canónica completa.

Este cambio es independiente de `align-logbook-response-envelope`; no modifica
el envelope, las rutas ni las reglas funcionales de los eventos.

## Goals / Non-Goals

**Goals:**

- Hacer obligatorios los nombres de transporte `x-id-consumidor` y
  `x-id-correlacion`, con generación de correlación cuando ésta no se envíe.
- Usar `idConsumidor` e `idCorrelacion` en las capas de aplicación e
  infraestructura.
- Escribir y consultar únicamente documentos con campos técnicos canónicos.
- Usar `idConsumidor + claveIdempotencia` como unicidad del registro interno.
- Mantener la redacción de headers, identificadores y PII en observabilidad.

**Non-Goals:**

- No aceptar aliases ni fallback para headers o campos legacy.
- No implementar dual-write, backfill, conversión ni eliminación de datos
  históricos.
- No cambiar rutas, envelopes, payloads funcionales, cifrado, ownership ni
  reglas de auditoría.
- No retirar el servicio Java ni declarar completado el cutover corporativo.

## Decisions

### Frontera estricta de headers

El guard leerá únicamente `x-id-consumidor`. La ausencia o falta de
autorización continuará produciendo `403` después de la autenticación
corporativa. `consumerId` no se leerá como alias.

El middleware de correlación leerá únicamente `x-id-correlacion`; cuando falte,
generará una correlación nueva y propagará el valor mediante
`x-id-correlacion` y `x-request-id`. `x-correlation-id` no será una entrada
válida.

Alternativa descartada: aceptar ambos nombres y normalizarlos. Mantendría
ambigüedad contractual y permitiría que clientes no migrados ocultaran el
incumplimiento del contrato.

### Rename transversal del consumidor

El principal autorizado, los puertos de aplicación, los comandos de casos de
uso, los contextos de registro, los adaptadores de repositorio y los mappers
usarán `idConsumidor`. El dominio funcional no recibirá valores directamente
del header; la identidad seguirá entrando por el principal autorizado.

La persistencia escribirá `idConsumidor` y el índice único se basará en
`{ idConsumidor: 1, claveIdempotencia: 1 }`, con un filtro parcial que requiera
los campos canónicos. El índice legacy no será utilizado por el runtime.

### Rename transversal de correlación

El dominio, casos de uso, mappers, documentos de infraestructura, métricas,
interceptores, filtros y normalización usarán `idCorrelacion`. Los documentos
nuevos no incluirán `correlationId`.

Las consultas de Logbook deberán limitarse a documentos que contengan los
campos canónicos requeridos por la operación. Un documento histórico que sólo
tenga `consumerId` o `correlationId` no será convertido ni considerado por las
operaciones nuevas.

Alternativa descartada: leer el campo legacy como fallback. Eso haría que el
runtime dependiera de un esquema que el cambio declara fuera de contrato.

### Índices sin migración de datos

La preparación del despliegue verificará la existencia y unicidad de los
campos canónicos que participarán en el índice. La creación del índice
canónico y la eventual eliminación controlada del índice legacy serán pasos
de infraestructura separados del código de aplicación.

No se actualizarán documentos históricos. Si el entorno conserva datos o
índices legacy, el despliegue deberá detenerse ante una incompatibilidad en
lugar de corregirla automáticamente.

### Observabilidad

La redacción cubrirá `x-id-consumidor`, `idConsumidor`, `x-id-correlacion` e
`idCorrelacion`, además de los secretos ya protegidos. Métricas y trazas sólo
conservarán metadatos correlacionables y nunca los valores de identidad.

## Risks / Trade-offs

- **[Risk]** Consumidores que envíen headers legacy recibirán rechazo. ->
  **Mitigation:** publicar el cambio como breaking change y actualizar los
  consumidores antes del despliegue.
- **[Risk]** Documentos históricos sin campos canónicos dejarán de ser
  consultables por este runtime. -> **Mitigation:** declarar explícitamente el
  alcance; no ejecutar backfill ni mezclar resultados legacy.
- **[Risk]** El índice canónico puede fallar por configuración o datos
  incompatibles. -> **Mitigation:** preflight de índices y unicidad; abortar
  antes del cutover.
- **[Risk]** Un rollback de código puede requerir el índice legacy. ->
  **Mitigation:** conservar un procedimiento de rollback de infraestructura
  aprobado y no retirar el índice legacy hasta cerrar el gate correspondiente.
- **[Risk]** El rename puede dejar referencias legacy en pruebas o logs. ->
  **Mitigation:** búsqueda estática, pruebas negativas de headers legacy y
  revisión de redacción.

## Migration Plan

1. Actualizar especificaciones, código, documentación y pruebas al contrato
   canónico.
2. Ejecutar búsqueda estática para confirmar que no queden referencias runtime
   a `consumerId` como header ni a `x-correlation-id` como transporte.
3. Verificar en el entorno objetivo los índices actuales y la ausencia de
   conflictos canónicos, sin modificar documentos.
4. Crear y validar el índice canónico de idempotencia.
5. Desplegar consumidores y Bitácora coordinadamente usando los headers
   canónicos.
6. Retirar el índice legacy sólo con aprobación explícita del gate de
   infraestructura; no ejecutar backfill.
7. Si falla una prueba contractual, de seguridad o de datos, detener el
   cutover y volver al artefacto anterior junto con el procedimiento de
   índices aprobado. No revertir documentos.
