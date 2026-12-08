# Tasks

## 1. Centralizar el contrato de errores

- [x] 1.1 Actualizar `src/common/response.ts` para centralizar el prefijo `Portal-Divisas-Configuraciones-Bitacora`, hacer opcional `codigo`, emitir códigos no `2xx` con el sufijo duplicado del status y reemplazar `detalles` por `detalle`; verificar con pruebas unitarias los códigos 400, 404, 409, 500 y 503, además de `info`.
- [x] 1.2 Actualizar `src/common/corporate-error.ts` y `src/common/all-exceptions.filter.ts` para que el rechazo corporativo 401 use el mismo prefijo, `detalle`, `info` y headers consistentes sin exponer valores sensibles; verificar con `tests/error-filter.test.ts` los casos 401/403, sanitización y headers.

## 2. Respuestas exitosas y límites HTTP

- [x] 2.1 Ajustar `src/common/response.interceptor.ts` para reconocer envelopes sin `codigo` y evitar anidamiento; verificar con `tests/providers.test.ts` que una respuesta existente sin `codigo` se conserve sin envolverse otra vez.
- [x] 2.2 Actualizar las respuestas HTTP de consultas y registro en `src/modules/logbook/presentation/logbook.controller.ts` sin cambiar rutas ni statuses, verificando que HTTP 200 y HTTP 201 omitan `codigo` y conserven `mensaje`, `folio` y `resultado` mediante `tests/http.test.ts`.
- [x] 2.3 Actualizar las aserciones de éxito en `tests/smoke.test.ts` y las pruebas HTTP relacionadas para verificar ausencia de `codigo` y presencia de `resultado`; ejecutar los casos específicos con Vitest.

## 3. Contrato, documentación y paridad

- [x] 3.1 Actualizar `tests/contract/negative-matrix.test.ts` y las aserciones negativas para cubrir `400/401/403/404/409/500/503`, el patrón `status.status` y la propiedad singular `detalle`; verificar que no quede `detalles` en envelopes de error del servicio.
- [x] 3.2 Actualizar `README.md`, `src/modules/logbook/README.md` y `docs/contract/logbook-inventory.md` con el prefijo de Bitácora, `detalle` singular y ausencia de `codigo` en `2xx`; verificar que los ejemplos y la matriz contractual sean coherentes con OpenSpec.
- [x] 3.3 Revisar `tests/parity/compare-logbook.ts` y fixtures de contrato para distinguir la divergencia contractual aprobada respecto a Java legacy sin modificar fixtures que representen evidencia histórica; verificar la normalización de `codigo`, `detalle` y forma del body.

## 4. Verificación de integración

- [x] 4.1 Ejecutar `pnpm lint`, `pnpm architecture` y `pnpm test`; confirmar compilación TypeScript, reglas de arquitectura y cobertura de respuestas exitosas y errores.
- [x] 4.2 Ejecutar `pnpm build` y validar el cambio con `openspec validate "align-logbook-response-envelope" --type change --strict`; confirmar que no se editaron `dist/` ni `dist-tools/`.
- [x] 4.3 Ejecutar las pruebas contractuales disponibles y revisar manualmente que body, `info`, `x-codigo`, `x-info` y `x-detalle` no expongan tokens, secretos, headers reales ni PII.

## Workflow follow-up

- Solicitar revisión de seguridad, consumidores y paridad antes de habilitar el nuevo envelope en tráfico productivo.
- Ejecutar `openspec verify --change "align-logbook-response-envelope"` antes de archivar el cambio.
