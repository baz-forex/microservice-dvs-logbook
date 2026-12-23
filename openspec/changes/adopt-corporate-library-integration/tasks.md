# Tasks

Coordinador: `../microservice-dvs-template/openspec/changes/standardize-dvs-corporate-libraries/`,
tareas 6.1–6.3. Se conserva el cambio activo de coordinación de auditoría y
el diff previo de `src/main.ts`.

## 1. Composición y configuración — coordinador 6.1

- [ ] 1.1 Alinear composición y configuración preservando reglas, contratos de auditoría y fronteras DDD; verificar imports/providers con pruebas focalizadas y ejecutar `pnpm build`, `pnpm type-check` y `pnpm architecture`.
- [ ] 1.2 Documentar APIs, versiones efectivas y justificación de wrappers en `docs/migration/corporate-integration.md`; verificar sustituciones con pruebas y registrar configuración por nombre y reversión del diff.

## 2. Regresiones y compatibilidad — coordinador 6.2

- [ ] 2.1 Completar y ejecutar regresiones de HTTP, autorización previa al caso de uso, integración real de cifrado sintético, errores, redacción y persistencia con adaptadores controlados; comprobar correlación vigente y ausencia de marcadores sensibles, distinguiendo ejecución real y dobles en la guía.
- [ ] 2.2 Verificar configuración incompleta y health de dependencias disponibles/fallidas/no configuradas mediante pruebas locales; si se requiere Mongo local, delimitar y autorizar su alcance antes de escribir y registrar por separado la evidencia de persistencia.
- [x] 2.3 Implementar y ejecutar fixtures de headers, envelopes, status, versionado, validación y serialización para éxito, rechazo, validación, inexistencia y error interno; verificar diagnóstico consumidor/campo ante divergencia sintética, Swagger y suites pertinentes sin ejecutar SUPERVISER.

## 3. Ejecución y evidencia — coordinador 6.3

- [ ] 3.1 Actualizar `docs/contract/logbook-inventory.md` y la guía con configuración, headers, comandos, límites y reversión; ejecutar `pnpm lint` y smoke local sintético y verificar los comandos documentados.
- [ ] 3.2 Consolidar revisión, versiones, resultados y límites en `docs/migration/corporate-integration.md`, enlazarlo desde Template y ejecutar validación estricta OpenSpec; verificar evidencia de todas las obligaciones locales sin atribuir persistencia productiva ni cerrar tareas ajenas de coordinación.

## Workflow follow-up

- Verificar implementación y reconciliar el coordinador antes de solicitar archivo.
- Sincronizar y archivar el cambio verificado respetando los cambios concurrentes.
