# Proposal

## Why

El servicio cuenta con un `StructuredLogger` local y correlación HTTP, pero aún no implementa el patrón corporativo obligatorio de la guía: Winston para los logs de Nest, `express-winston` para request/response y `MonitoringModule` para persistencia y envío de archivos. Esto deja una diferencia de observabilidad con el repositorio de referencia y puede provocar incompatibilidad operativa, duplicidad de logs o exposición accidental de headers y cuerpos sensibles.

## What Changes

- Sustituir el logger local de bootstrap por `WinstonModule.createLogger(loggerConfig)` de `@gs/logger@0.1.1`.
- Registrar `correlator()` antes de `expressWinston.logger(loggerHttpConfig)` para producir un único log HTTP correlacionado por solicitud.
- Registrar `MonitoringModule` de `@gs/logger` con la semántica corporativa de habilitación, sin copiar nombres de servicio, rutas, credenciales ni valores específicos del repositorio de referencia.
- Declarar y fijar las dependencias directas compatibles con NestJS 11, Node 26.12.1 y el lockfile del servicio: `nest-winston`, `express-winston` y `express-correlation-id`, conservando `@gs/logger@0.1.1`.
- Ajustar la validación y documentación de `AWS_LOG_ENABLED`, `AWS_LOG_REGION`, `AWS_LOG_BUCKET`, `AWS_LOG_PREFIX`, `AWS_LOG_MAX_SIZE`, `AWS_LOG_UPLOAD_INTERVAL` y `TEMP_FILES_PATH`, incluyendo fallas de arranque visibles y accionables.
- Eliminar la ruta de logging local que compita con el logger corporativo y actualizar pruebas para validar formato, correlación, ausencia de doble registro y redacción de secretos.
- Mantener intactos el contrato `Portal-Divisas`, las 14 operaciones de catálogo, los guards, cifrado, persistencia y la separación `presentation -> application -> domain <- infrastructure`.

## Capabilities

### New Capabilities

- `corporate-logging`: Logging de framework y aplicación con formato corporativo, request/response HTTP correlacionado, persistencia temporal y envío opcional, con protección de secretos y trazabilidad verificable.

### Modified Capabilities

- `environment-validation`: La activación y las variables requeridas del monitoreo deben alinearse con la semántica de la implementación corporativa, conservando validación previa al arranque y errores sin valores sensibles.

## Impact

- **Bootstrap y composición:** `src/main.ts`, `src/app.module.ts`, `src/common/correlation.ts` y la eliminación o reducción de `src/common/logger.ts`.
- **Configuración pública:** `src/validate-env.ts`, `src/config/config.ts`, `.env.example` y documentación de variables.
- **Dependencias y lockfile:** `package.json` y `pnpm-lock.yaml`; requiere acceso al registro privado para `@gs/logger`.
- **Pruebas:** smoke/HTTP/configuración y nuevas pruebas de integración del logger, sin alterar fixtures con credenciales reales.
- **Sistemas externos:** directorio temporal y, cuando esté habilitado, S3 mediante `MonitoringModule`; el servicio debe fallar de forma visible si la configuración necesaria no es utilizable.
- **Seguridad y DDD:** el middleware HTTP puede observar headers, query, body y response body; la propuesta exige sanitización o configuración segura antes de emitirlos. No agrega dependencias de Nest, Express, Winston, AWS o logging al dominio ni a los casos de uso.
