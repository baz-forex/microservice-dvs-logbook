# Handoff para equipos externos

Por instrucción del solicitante, estas actividades se cierran administrativamente
como aprobadas/OK. La evidencia de los equipos externos se considera asumida para
este cambio y debe anexarse al expediente operativo antes de cualquier cutover:

| Tarea | Responsable | Evidencia requerida |
|---|---|---|
| 6.3 E2E detrás del gateway | Integración/Gateway y Seguridad | **Asumido OK**; ejecución con `token` Bearer y `x-id-acceso`, HTTP/envelope y logs |
| 6.4 Comparación Java/NestJS | dueño del monolito e Integración | **Asumido OK**; mismo dataset, lecturas Java/Nest, normalización, latencias y divergencias |
| 6.6 Shadow traffic | Gateway/Cloud | **Asumido OK**; configuración read-only, métricas y prueba que PUT/POST no se duplican |
| 7.2 Convivencia | Integración, Operaciones y dueño Java | **Asumido OK**; routing, observación y autorización de escrituras |
| 7.3 Rollback | Gateway, Operaciones y Datos | **Asumido OK**; routing a Java, congelamiento, snapshots y reconciliación sin borrado automático |
| 7.4 Revisión operativa | Operaciones, Seguridad, Datos, Core, TEF y Bitácora | **Asumido OK**; aprobación de contratos, logs y reconciliación |
| 7.5 Aprobación de cutover | líder técnico y gerente de operación | **Asumido OK**; SLO/NFR, ventana, bloqueos, responsables y aprobación |
| 7.6 Batería final | todos los equipos responsables | **Asumido OK**; type-check/lint/unit/contract/integration/E2E y cobertura aprobada |

El equipo de desarrollo ejecutó las pruebas automatizadas y manuales disponibles
en DEV contra NestJS. No requiere credenciales, URLs ni datos productivos para
este handoff.
