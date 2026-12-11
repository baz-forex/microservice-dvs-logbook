# Design

## Context

El repositorio actual ya consume `@gs/logger@0.1.1`, `nest-winston`,
`express-winston` y `express-correlation-id`, pero configura el logger de Nest
después de crear la aplicación, mantiene tres identificadores de correlación
HTTP y registra eventos en un `MetricsSink` local sin exportador. La referencia
corporativa usa un logger temprano, mientras que el paquete corporativo incluye
efectos globales de buffer temporal, intervalos y serialización de mensajes.

El servicio no tiene gateway. La autenticación y autorización local conservan
`token`, `x-id-acceso` y `x-id-consumidor`; la única correlación HTTP será
`x-id-correlacion`, autogenerada cuando falte.

## Goals / Non-Goals

**Goals:**

- Capturar también los logs tempranos de Nest con el logger corporativo.
- Mantener un solo logger inyectable y un único contexto de correlación.
- Evitar headers, cuerpos, queries, credenciales, PII y material criptográfico
  en consola, buffer temporal o archivos enviados.
- Eliminar cualquier acumulador local de métricas y conservar sólo el
  monitoreo corporativo explícitamente configurado.
- Retirar completamente `x-id-solicitud`, `x-id-traza`, `requestId` y `traceId`
  del runtime y del contrato activo.
- Preservar la autorización por `x-id-consumidor` y su allowlist.
- Mantener `folio`, `idCorrelacion` y la compatibilidad funcional restante.

**Non-Goals:**

- No cambiar el mecanismo corporativo de autenticación ni los algoritmos de
  `@gs/proxy`, `@gs/crypto` o `@gs/auth`.
- No retirar `x-id-consumidor`.
- No activar gateway, tracing distribuido adicional, OpenTelemetry ni otro
  agente de observabilidad.
- No modificar persistencia, documentos históricos, índices, backfill,
  dual-write o datos productivos.
- No copiar el debug de Mongoose ni los mensajes inseguros de la referencia.

## Decisions

### 1. Logger temprano con una sola instancia

Se conservará `WinstonModule.forRoot(loggerConfig)` como composition root para
que módulos y adapters puedan inyectar el logger. `NestFactory.create` usará
`bufferLogs: true`; inmediatamente después de crear la aplicación se instalará
`RedactingLogger` sobre `WINSTON_MODULE_NEST_PROVIDER`, lo que permite liberar
los logs tempranos ya redirigidos sin crear un segundo logger.

**Alternativa descartada:** usar únicamente `WinstonModule.createLogger` en
`NestFactory.create`. Captura el bootstrap, pero obliga a resolver por separado
la instancia inyectable y puede duplicar transports o debilitar la frontera de
redacción.

### 2. Carga condicional del monitoreo

Se conservará la carga de `MonitoringModule` únicamente cuando
`AWS_LOG_ENABLED` no sea exactamente `false`. `loadCorporateLogger` continuará
aislando los intervalos creados por el paquete cuando el monitoreo está
deshabilitado. Las variables de ambiente seguirán validándose antes de
componer módulos y sin imprimir valores fallidos.

**Alternativa descartada:** importar siempre el módulo estáticamente. La
versión instalada crea temporizadores al cargar el paquete aun cuando el
monitoreo esté apagado.

### 3. Allowlist HTTP y redacción en dos fronteras

La configuración derivada de `loggerHttpConfig` excluirá headers completos y
limitará los logs HTTP a operación, URL normalizada, status, latencia y
correlación. Los filtros de request/response permanecerán como defensa
secundaria para cuerpos JSON o propiedades habilitadas por una ruta.

La sanitización reutilizable se ubicará fuera del dominio y se aplicará:

1. antes de entregar metadata a `express-winston`;
2. antes de serializar logs de aplicación en
   `CorporateAuditLoggerAdapter`;
3. en el wrapper de `LoggerService` para mensajes emitidos por dependencias
   corporativas.

La salida será una allowlist de metadatos operativos, no una confianza basada
únicamente en nombres de campos sensibles.

**Alternativa descartada:** conservar `requestWhitelist` corporativa completa y
confiar sólo en `headerBlacklist`. Un header o cuerpo nuevo podría evadir una
lista negra incompleta.

### 4. Correlación única y limpieza de headers retirados

`correlationMiddleware` leerá `x-id-correlacion`, generará un UUID cuando falte
y establecerá el contexto de `express-correlation-id` con ese valor. Los
headers `x-id-solicitud` y `x-id-traza` se eliminarán del request antes de que
continúe el pipeline y nunca se escribirán en la respuesta.

`ResponseInterceptor`, `AllExceptionsFilter`, controladores y casos de uso
usarán únicamente `correlator.getId()`/`idCorrelacion`. No se creará fallback a
`x-correlation-id`, `x-request-id` ni `x-trace-id`.

**Alternativa descartada:** conservarlos sólo como aliases internos. Eso
mantendría la superficie duplicada y contradice la decisión de que el servicio
no usa gateway.

### 5. Autorización separada de correlación

`x-id-consumidor` seguirá siendo leído sólo después de validar `token` y
`x-id-acceso`, y se comparará contra `LOGBOOK_ALLOWED_CONSUMERS`. Su valor no
se incluirá en logs, respuestas ni metadata HTTP. `idCorrelacion` servirá para
trazabilidad y `folio`, nunca para autorización o idempotencia.

### 6. Eliminación del colector local de métricas

No se mantendrá un colector de métricas en memoria ni un interceptor global
para almacenar eventos operativos. Se retirarán los providers y archivos
asociados, así como sus pruebas y referencias en documentación activa.

**Alternativa descartada:** conservar el `MetricsSink` aunque no exista
exportador. Eso mantendría estado no persistente, crecimiento potencial por
proceso y una falsa apariencia de observabilidad disponible.

El `MonitoringModule` de `@gs/logger` permanece fuera de esta decisión porque
pertenece al mecanismo corporativo de logging/monitoreo y no al colector local.

### 7. Contrato versionado

La eliminación de headers de respuesta y de observabilidad se tratará como
breaking change conforme a la política del contrato. Se conservará el
artefacto histórico y se preparó una nueva versión contractual de OpenAPI,
con los cuatro headers vigentes: `token`, `x-id-acceso`, `x-id-consumidor` y
`x-id-correlacion`. La estrategia y la publicación de la versión 1.1.0 fueron
aprobadas explícitamente el 10/12/2026; la habilitación conserva los gates
operativos, routing y rollback.

## Risks / Trade-offs

- **[Risk]** Un consumidor directo podría depender de los headers retirados.
  → **Mitigation:** actualizar inventario y contrato, probar únicamente los
  cuatro headers aprobados y bloquear el despliegue si una prueba contractual
  detecta dependencia.
- **[Risk]** La redacción puede ocultar información útil para diagnóstico.
  → **Mitigation:** conservar operación, status, latencia, `folio`,
  `idCorrelacion`, tipo de error y resultado de redacción en logs seguros.
- **[Risk]** Al eliminar el colector local se pierde el snapshot en memoria que
  sólo estaba disponible dentro del proceso. → **Mitigation:** aceptar la
  pérdida porque no era un canal operativo soportado y conservar el monitoreo
  corporativo aprobado, sin crear almacenamiento alternativo.
- **[Risk]** `@gs/logger` mantiene efectos globales al importarse.
  → **Mitigation:** conservar la carga condicional controlada y probar
  monitoreo activado/desactivado con directorios temporales sintéticos.
- **[Risk]** Un string JSON puede evadir la redacción recursiva.
  → **Mitigation:** sanitizar metadata como objeto antes de serializarla y
  probar el adapter real con valores sintéticos protegidos.
- **[Risk]** El logger corporativo y la versión actual de `nest-winston` pueden
  diferir de la referencia.
  → **Mitigation:** ejecutar pruebas de bootstrap y formato con las versiones
  fijadas en el lockfile antes de aceptar el cambio.

## Migration Plan

1. Actualizar el contrato activo y el delta OpenSpec con los cuatro headers y
   la eliminación de los dos headers de diagnóstico.
2. Implementar el bootstrap con buffer de logs y la frontera de redacción.
3. Eliminar `MetricsSink`, `MetricsInterceptor`, sus providers, archivos de
   prueba y referencias documentales activas.
4. Eliminar la propagación, fixtures y documentación de
   `x-id-solicitud` y `x-id-traza`.
5. Ejecutar pruebas unitarias, HTTP, seguridad, logging, monitoreo, arquitectura
   y build, sin pruebas ni snapshots de métricas locales.
6. Validar el nuevo documento OpenAPI y las solicitudes directas sin gateway.
7. Publicar la nueva versión contractual y habilitarla sólo con aprobación de
   consumidores.

El rollback será de código, configuración y routing de versión; no eliminará ni
transformará documentos persistidos.
