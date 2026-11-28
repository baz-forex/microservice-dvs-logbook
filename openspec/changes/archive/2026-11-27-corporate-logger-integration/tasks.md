# Tasks

## 1. Dependencias y contrato de ambiente

- [x] 1.1 Declarar `nest-winston` y `express-winston` con versiones compatibles con NestJS 11/Express 5, conservar `@gs/logger@0.1.1` y actualizar `pnpm-lock.yaml` usando `./downloadeps.sh`; verificar que el lockfile resuelva las exportaciones corporativas y que `pnpm list --depth 0` no reporte dependencias faltantes.
- [x] 1.2 Ajustar `src/validate-env.ts` y la configuración relacionada para que solo la cadena exacta `AWS_LOG_ENABLED=false` deshabilite el monitoreo, validar `AWS_LOG_UPLOAD_INTERVAL` con default `10000` y mantener errores sin valores sensibles; verificar con pruebas de ambiente los caminos `false`, ausente, `true`, variables faltantes y números inválidos.
- [x] 1.3 Actualizar `.env.example` y `docs/validacion-variables-ambiente.md` con los defaults, variables obligatorias, semántica de habilitación y requisitos de `TEMP_FILES_PATH`; verificar que no contengan credenciales, rutas del repositorio de referencia ni valores secretos.

## 2. Bootstrap y composición corporativa

- [x] 2.1 Sustituir `StructuredLogger` en `src/main.ts` por `WinstonModule.createLogger(loggerConfig)` y conservar listen, versionado, Swagger y mensajes de bootstrap; verificar compilación con `pnpm type-check` y que los logs de arranque usen `log_data` sin correlation ID inventado.
- [x] 2.2 Ajustar `src/app.module.ts` para registrar el `MonitoringModule` exportado por `@gs/logger` cuando el monitoreo no esté explícitamente deshabilitado, evitando inicializar timers en el camino deshabilitado; verificar composición con `AWS_LOG_ENABLED=false` y con configuración habilitada sintética.
- [x] 2.3 Reestructurar `src/common/correlation.ts` para conservar `x-correlation-id`, `x-request-id` y folios sin crear un segundo contexto, y registrar `expressWinston.logger(loggerHttpConfig)` después de la correlación; actualizar las pruebas HTTP para verificar un único evento por request, status, duración y correlation ID.
- [x] 2.4 Retirar o dejar sin uso la ruta de logging local que compita con el logger corporativo, sin modificar dominio, casos de uso ni adaptadores de catálogos; verificar `pnpm architecture` y una búsqueda de imports que confirme que ninguna capa de dominio/aplicación depende de logging o infraestructura.

## 3. Sanitización y pruebas de seguridad

- [x] 3.1 Implementar la sanitización de request/response en la frontera HTTP usando filtros soportados por la versión fijada de `express-winston` o un adaptador equivalente, cubriendo headers de autenticación/proxy, secretos anidados, PII y datos financieros sin modificar el body real; verificar pruebas unitarias con objetos anidados y claves sensibles.
- [x] 3.2 Actualizar `tests/smoke.test.ts` y `tests/http.test.ts` con fixtures sintéticos que demuestren que ningún token, contraseña, llave o header real aparece en stdout, metadata o archivo temporal; verificar también que el envelope `Portal-Divisas` y las respuestas cifradas no cambian.
- [x] 3.3 Documentar en la documentación operativa la lista de campos permitidos/redactados y el comportamiento de falla visible ante directorio temporal no escribible; verificar revisión de Seguridad y que la documentación no incluya PII, credenciales o headers reales. La revisión de Seguridad se realizará por el equipo AWS Cloud debido a que no existe infraestructura local para ejecutarla.

## 4. Persistencia temporal y operación controlada

- [x] 4.1 Añadir pruebas controladas del camino habilitado con directorio temporal sintético, tamaño e intervalo definidos, verificando que se escribe el registro corporativo y que la aplicación puede procesar solicitudes sin bloquearlas ni contactar destinos reales.
- [x] 4.2 Añadir pruebas del camino deshabilitado que confirmen ausencia de `MonitoringModule`, timers y envío externo, y que el arranque falla antes de `listen` cuando falta una variable requerida o el directorio no es utilizable; verificar ausencia de handles abiertos al finalizar Vitest.
- [x] 4.3 Obtener la confirmación de Operaciones para bucket, prefijo, tamaño, intervalo y permisos por ambiente, y registrar el procedimiento de rollback; verificar que la checklist de despliegue contiene criterios de rollback por secreto expuesto, duplicidad, cambio de contrato o fallo de arranque. Las validaciones de infraestructura y la confirmación operativa quedan a cargo del equipo AWS Cloud, porque no existe infraestructura local para realizarlas.

## 5. Verificación integral y paridad

- [x] 5.1 Ejecutar `pnpm lint`, `pnpm architecture`, `pnpm type-check`, `pnpm test` y `pnpm build`; verificar que la suite completa pase y que el dominio conserve sus restricciones arquitectónicas.
- [x] 5.2 Ejecutar `pnpm test:contract`, `pnpm test:e2e` y `pnpm test:parity` cuando estén disponibles sus dependencias externas; verificar que las 14 operaciones, casing, status, headers y envelopes de `Portal-Divisas` no presenten diferencias atribuibles al logger.
- [x] 5.3 Realizar smoke manual con una ruta exitosa y una ruta con error, revisar stdout y archivo temporal, y verificar formato `log_data`, correlación, método, URL, status, duración, ausencia de doble registro y ausencia de información sensible.

## Workflow follow-up

- Solicitar revisión de la propuesta, specs, diseño y tareas antes de iniciar `openspec apply`.
- Después de completar la implementación y sus verificaciones, validar el cambio y archivarlo mediante el workflow OpenSpec correspondiente.
