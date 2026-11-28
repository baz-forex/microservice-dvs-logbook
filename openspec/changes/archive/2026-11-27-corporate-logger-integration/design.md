# Design

## Context

La guía `docs/winston-logger-integration.md` identifica como referencia
`/Users/phinder2024/Devs/BAZ/backend/TDM_COINPRO/microservice-tdm-superviser`.
Ambos servicios usan Node 26.12.1, NestJS 11 y `@gs/logger@0.1.1`; el destino
ya tiene `express-correlation-id` y `@gs/logger`, pero no declara directamente
`nest-winston` ni `express-winston`.

El destino actualmente instancia `StructuredLogger` en `src/main.ts` y usa un
middleware propio que genera/propaga `x-correlation-id` y `x-request-id`.
`src/app.module.ts` carga `MonitoringModule` solo cuando
`AWS_LOG_ENABLED === 'true'`, mientras `src/validate-env.ts` convierte esa
variable a booleano con default `false`. La referencia deshabilita el módulo
únicamente cuando la cadena es exactamente `false`. La especificación de
`corporate-logging` y la delta de `environment-validation` hacen explícita esa
adaptación de comportamiento.

La implementación instalada de `@gs/logger@0.1.1` exporta `loggerConfig`,
`loggerHttpConfig` y `MonitoringModule`. Sus transportes producen el envelope
`log_data`, escriben a `TEMP_FILES_PATH` y pueden enviar archivos a S3. Su
configuración HTTP incluye headers, query, body y response body; por ello la
sanitización es una frontera obligatoria del servicio y no se delegará a
fixtures ni al dominio.

## Goals / Non-Goals

**Goals:**

- Conectar el logger de Nest y los logs HTTP al formato y transportes
  corporativos reales del paquete instalado.
- Mantener una sola fuente de correlación, preservar los headers de respuesta
  actuales y garantizar que el contexto exista antes del registro HTTP.
- Validar el camino de monitoreo antes de abrir el puerto y controlar el ciclo
  de persistencia/envío mediante las variables documentadas.
- Redactar secretos y PII antes de que entren a los metadatos del logger HTTP,
  sin alterar la respuesta enviada al consumidor.
- Mantener intactos Portal-Divisas, las 14 operaciones, seguridad, cifrado,
  persistencia y las fronteras DDD.

**Non-Goals:**

- No cambiar el envelope HTTP, rutas, versionado, guards, cifrado ni reglas de
  negocio.
- No crear un formatter local que replique `log_data`, `Level`, `Mensaje` o
  `TiempoTotal`.
- No agregar Winston, Express, AWS ni `@gs/logger` al dominio, aplicación o
  puertos.
- No copiar credenciales, nombres de servicio, rutas absolutas ni valores del
  repositorio de referencia.
- No convertir health/status en readiness de dependencias externas.

## Decisions

### 1. Usar los exports corporativos como fuente de verdad

`loggerConfig` y `loggerHttpConfig` se importarán de `@gs/logger@0.1.1` y se
entregarán al adaptador de Winston y al middleware HTTP. Esto conserva el
formato, transports y escritura temporal que consumen operaciones y auditoría.

**Alternativas consideradas:** conservar `StructuredLogger` habría mantenido
un formato local sin persistencia corporativa; duplicar el formatter de
`@gs/logger` habría creado divergencia y riesgo de incompatibilidad.

### 2. Instalar el logger de Nest fuera del ciclo DI

El bootstrap pasará el resultado equivalente a
`WinstonModule.createLogger(loggerConfig)` en `NestFactory.create`. La aplicación
seguirá pudiendo usar `Logger` de Nest; no se inyectará una instancia de Winston
en casos de uso.

**Alternativas consideradas:** registrar Winston con `forRoot` en un módulo
habría retrasado el logger de mensajes tempranos de bootstrap y no coincide con
la referencia; una implementación propia mantendría el problema de formato.

### 3. Ordenar correlación, headers y logger HTTP sin duplicar contexto

El bootstrap instalará el middleware corporativo de correlación antes de
`expressWinston.logger(loggerHttpConfig)`. Se conservará un adaptador transversal
mínimo para publicar `x-correlation-id` y `x-request-id` como hoy, pero no
generará un segundo contexto ni registrará eventos HTTP propios. Si ese
adaptador permanece en `src/common/correlation.ts`, solo envolverá el contexto
corporativo; la finalización HTTP será responsabilidad exclusiva de
`express-winston`.

**Alternativas consideradas:** dejar el middleware actual como logger HTTP
duplicaría eventos; eliminarlo sin reemplazo podría romper headers y folios
existentes.

### 4. Sanitizar en el límite HTTP y conservar el formatter corporativo

Se usará la configuración corporativa como base y se aplicarán filtros de
request/response o un adaptador equivalente soportado por la versión fijada de
`express-winston`. Los campos de autorización, proxy, secretos, llaves,
contraseñas, PII y datos financieros se omitirán o sustituirán antes de llegar
al metadata logueado. No se modificará el body real de Express ni el envelope
de Portal-Divisas.

Si la API exacta de la versión fijada no permite filtros seguros, la tarea de
integración deberá encapsular la sanitización antes del middleware, sin
reimplementar el formatter. No se aceptará habilitar el registro de headers y
bodies sin una prueba que demuestre que los valores sensibles no aparecen.

**Alternativas consideradas:** confiar en `@gs/logger` no es suficiente porque
su configuración observada incluye headers y cuerpos sin redacción; eliminar
todo request/response perdería método, URL, status, duración y diagnóstico
corporativo.

### 5. Cargar `MonitoringModule` según la cadena corporativa

La composición seleccionará el módulo cuando `AWS_LOG_ENABLED` no sea
exactamente `false`; la validación usará la misma semántica y exigirá destino,
límites y directorio temporal en ese camino. Se conservará la carga condicional
del módulo para evitar inicializar timers de monitoreo en ambientes que lo
deshabilitan, aunque la exportación usada será la misma de la referencia.

`AWS_LOG_UPLOAD_INTERVAL` será opcional con default `10000` ms del paquete;
`AWS_LOG_MAX_SIZE` y las demás variables requeridas se validarán sin registrar
sus valores.

**Alternativas consideradas:** el comportamiento actual `true`-only evita
timers por defecto, pero contradice la guía y puede omitir logs operativos;
activar siempre sin validar configuración puede fallar tarde o iniciar con un
destino inutilizable.

### 6. Mantener la integración fuera del dominio

Los cambios se limitarán a bootstrap, composición transversal, configuración,
dependencias, documentación y pruebas. Las capas `domain` y `application`
seguirán sin imports de NestJS, Express, Winston, AWS o `@gs/logger`.

**Alternativas consideradas:** inyectar un logger corporativo en los casos de
uso agregaría una dependencia de infraestructura y mezclaría bounded contexts;
el logger de Nest ya centraliza los mensajes sin ese acoplamiento.

## Risks / Trade-offs

- **[Exposición de headers y bodies]** → aplicar filtros explícitos, usar
  fixtures sintéticos y bloquear la aceptación si un token aparece en salida,
  archivo temporal o metadata.
- **[Cambio de default de monitoreo]** → documentar que `false` debe ser
  explícito, actualizar `.env.example` y fijar `AWS_LOG_ENABLED=false` en
  perfiles de pruebas/desarrollo que no tengan destino corporativo.
- **[Timers y handles abiertos]** → carga condicional de `MonitoringModule`,
  cierre controlado de la aplicación en pruebas y verificación de ausencia de
  handles al ejecutar Vitest.
- **[Incompatibilidad de versiones]** → fijar `nest-winston` y
  `express-winston` compatibles con NestJS 11/Express 5, actualizar lockfile
  mediante el flujo privado `downloadeps.sh` y ejecutar `type-check`, build y
  suite completa.
- **[Doble registro o costo operativo]** → retirar el logger HTTP local, probar
  exactamente un evento por request y revisar logs de una ruta de éxito y una
  de error.
- **[Falla de S3 o directorio temporal]** → validar antes de `listen`, propagar
  un error accionable sin secretos y definir como criterio de rollback cualquier
  arranque que no pueda inicializar el camino habilitado.
- **[Pérdida de trazabilidad]** → correlacionar `requestId`/`traceId` existentes
  con el correlation ID corporativo, verificar headers de respuesta y conservar
  métricas actuales sin registrar valores sensibles.

## Migration Plan

1. Actualizar dependencias y lockfile, después validar que las exportaciones
   corporativas y las versiones instaladas coincidan con la referencia.
2. Implementar bootstrap, correlación, filtros de sanitización, composición
   condicional y variables/documentación sin modificar handlers de catálogo.
3. Ejecutar pruebas unitarias de configuración/sanitización y pruebas HTTP con
   `AWS_LOG_ENABLED=false`; luego ejecutar una prueba controlada habilitada con
   directorio temporal sintético y destino de prueba.
4. Verificar formato corporativo, correlation ID, método, URL, status,
   duración, ausencia de duplicados y que no haya secretos en stdout ni archivo.
5. Ejecutar `pnpm lint`, `pnpm architecture`, `pnpm test`, `pnpm build` y las
   pruebas de contrato/e2e/paridad disponibles en el ambiente.
6. **Rollback:** si falla el arranque, aparece un secreto, se duplica un evento
   o cambia Portal-Divisas, revertir bootstrap/dependencias/configuración al
   estado anterior y desplegar con el logger local existente. No borrar logs
   producidos para investigación; invalidar únicamente archivos temporales del
   despliegue fallido según el procedimiento operativo.

## Security and Operations

- **AS-IS:** el logger local redacta algunas claves planas, pero no cubre el
  flujo HTTP corporativo ni todos los cuerpos anidados; el logger corporativo
  observado recibe headers y cuerpos completos.
- **TO-BE:** redacción recursiva o filtros equivalentes en el límite HTTP,
  errores de validación con nombres de variables únicamente y ningún token,
  header real, llave, PII o credencial en logs, métricas, fixtures o mensajes
  de arranque.
- **Telemetría:** cada evento HTTP debe poder asociarse por correlation ID con
  `requestId`/`traceId` cuando existan; se validarán métricas de status,
  duración y resultado sin payload sensible. Los fallos de inicialización deben
  emitir contexto accionable sin valores de configuración.
- **Aprobaciones pendientes:** Seguridad debe aprobar la lista de campos
  permitidos/redactados de request y response; Operaciones debe confirmar
  bucket, prefijo, tamaño, intervalo y permisos del directorio temporal por
  ambiente antes de habilitar S3.
