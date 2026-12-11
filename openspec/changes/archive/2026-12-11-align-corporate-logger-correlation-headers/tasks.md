# Tasks

## 1. Preparación y contrato de observabilidad

- [x] 1.1 Confirmar el inventario de consumidores y el contrato directo sin
  gateway; verificar en el registro de cambio que los únicos headers de entrada
  son `token`, `x-id-acceso`, `x-id-consumidor` y `x-id-correlacion`, y que
  `x-id-solicitud`/`x-id-traza` están fuera del contrato.
- [x] 1.2 Definir la allowlist de metadata operativa y sus límites de tamaño en
  la configuración de logger; verificar mediante pruebas unitarias que tokens,
  credenciales, PII, cookies, cuerpos, queries y material criptográfico no
  atraviesen la política.

## 2. Integración segura del logger corporativo

- [x] 2.1 Ajustar `src/main.ts` y `src/app.module.ts` para inicializar el logger
  corporativo con buffering de bootstrap y una sola instancia inyectable;
  verificar que los logs tempranos y de aplicación usen el formato corporativo
  sin duplicar transports.
- [x] 2.2 Mantener la carga condicional de `MonitoringModule` y el manejo seguro
  de `AWS_LOG_ENABLED`; verificar los escenarios habilitado, deshabilitado y
  error de inicialización sin intervalos huérfanos ni fallback inseguro.
- [x] 2.3 Mantener deshabilitado cualquier debug de MongoDB/DocumentDB y
  proteger errores de persistencia; verificar por búsqueda estática y prueba de
  logging que no se emitan queries, documentos completos ni filtros sensibles.

## 3. Eliminación del subsistema local de métricas

- [x] 3.1 Eliminar `src/common/metrics.ts` y
  `src/common/metrics.interceptor.ts`, junto con sus interfaces, acumuladores y
  lógica de registro; verificar que la aplicación compile sin esos módulos.
- [x] 3.2 Retirar `MetricsSink` y `MetricsInterceptor` de todos los providers e
  interceptores globales de `src/app.module.ts`; verificar por búsqueda estática
  que no existan imports, tokens DI ni referencias runtime a esos componentes.
- [x] 3.3 Eliminar `tests/metrics.test.ts` y
  `tests/coordination-metrics.test.ts`; verificar que las pruebas restantes no
  dependan de snapshots o almacenamiento local de métricas.

## 4. Sanitización de logs HTTP y de aplicación

- [x] 4.1 Actualizar `src/common/http-logger.ts` y
  `src/common/redacting-logger.ts` para usar una allowlist HTTP, excluir
  headers/cuerpos completos y conservar sólo metadatos operativos mínimos;
  verificar ausencia de secretos en logs de solicitudes y respuestas sintéticas.
- [x] 4.2 Corregir `CorporateAuditLoggerAdapter` para sanitizar metadata como
  objeto antes de serializarla; verificar con el adapter real que JSON
  serializado, snapshots, identidad y campos sensibles no aparezcan en el
  mensaje emitido.
- [x] 4.3 Aplicar la misma frontera de redacción a logs de dependencias y
  actualizar las pruebas de seguridad de logger; verificar que ningún token,
  header sensible, PII, llave o cuerpo completo llegue a consola, archivo
  temporal o monitoreo.

## 5. Correlación única y eliminación de headers retirados

- [x] 5.1 Actualizar `src/common/correlation.ts` para aceptar sólo
  `x-id-correlacion`, autogenerarlo cuando falte y retirar del request
  `x-id-solicitud`/`x-id-traza` antes del pipeline; verificar recepción,
  generación, propagación y ausencia de aliases.
- [x] 5.2 Actualizar `response.interceptor.ts`, `all-exceptions.filter.ts` y
  los controladores para derivar `folio` y respuestas únicamente de
  `x-id-correlacion`; verificar que ninguna respuesta genere o devuelva los
  headers retirados.
- [x] 5.3 Eliminar `requestId` y `traceId` de normalizadores, adaptadores y
  cualquier metadata de aplicación; verificar por búsqueda estática que sólo
  permanezca `idCorrelacion` como correlación activa.
- [x] 5.4 Conservar la autorización de `x-id-consumidor` después de validar
  `token` y `x-id-acceso`; verificar con pruebas HTTP que quitar los headers de
  solicitud/traza no altera la allowlist ni permite bypass de autorización.

## 6. Contrato, OpenAPI y documentación operativa

- [x] 6.1 Actualizar la versión contractual y
  `docs/portal-divisas-configuraciones-bitacora-v1_0.yaml` para declarar los
  cuatro headers vigentes, la generación de correlación cuando falte y la
  eliminación de los dos headers de diagnóstico; verificar el documento con el
  validador OpenAPI disponible.
- [x] 6.2 Actualizar inventario, matriz de seguridad, especificación funcional,
  README, prompts y runbooks activos para declarar que no existe gateway, que
  `x-id-consumidor` permanece requerido y que no existen métricas locales ni
  referencias a `MetricsSink`; verificar que los documentos no describan
  `MetricsSink`, `MetricsInterceptor` o snapshots en memoria como capacidades.
- [x] 6.3 Revisar el delta OpenSpec y registrar fuentes de evidencia, aprobaciones
  otorgadas, riesgos aceptados, rollback y telemetría permitida; verificar
  `openspec validate "align-corporate-logger-correlation-headers" --type change
  --strict`.

## 7. Verificación integrada

- [x] 7.1 Actualizar pruebas unitarias, HTTP, configuración, correlación,
  redacción y bootstrap para cubrir los criterios de aceptación sin métricas
  locales; verificar con `pnpm test`.
- [x] 7.2 Ejecutar una búsqueda estática de `MetricsSink`,
  `MetricsInterceptor`, `metrics.ts`, `metrics.interceptor.ts`,
  `requestId` y `traceId` en runtime, pruebas y documentación activa; verificar
  que no queden referencias soportadas fuera de evidencia histórica.
- [x] 7.3 Ejecutar validaciones estáticas y de arquitectura; verificar con
  `pnpm type-check` y `pnpm architecture`.
- [x] 7.4 Ejecutar el build y revisar el diff final; verificar con `pnpm build`,
  confirmar que `dist/` y `dist-tools/` sólo sean salidas generadas y que no
  se hayan modificado datos, esquemas, índices, backfill o dual-write.

## Workflow follow-up

- La aprobación contractual de `Portal-Divisas-Configuraciones-Bitacora` v1.1.0
  quedó registrada el 10/12/2026. Sólo permanecen los gates operativos,
  evidencia de ambiente y la aprobación de habilitación de consumidores antes
  de dirigir tráfico a la nueva versión.
- Ejecutar `openspec verify` después de implementar y antes de archivar el
  cambio.
