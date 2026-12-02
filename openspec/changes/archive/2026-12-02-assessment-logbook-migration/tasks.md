# Tasks

> Las tareas 1.x corresponden al baseline AS-IS y no habilitan runtime ni
> escrituras. Las tareas 2.x–6.x implementan `logbook` después de completar el
> baseline, usando la copia local de `catalogs` solo como referencia y sin migrar
> datos compartidos. Las
> tareas 7.x–8.x son gates operativos condicionados a aprobación funcional,
> arquitectura, seguridad y datos; no deben ejecutarse por inferencia técnica.

## 1. Baseline AS-IS y contrato

- [x] 1.1 Completar el inventario funcional y técnico de `api/bitacora`, consumidores de `BitacoraServiceImpl`, rutas relacionadas, persistencia, seguridad, integraciones, pruebas y operación; verificar que cada hallazgo tenga hecho, evidencia, interpretación, hipótesis, decisión pendiente e impacto.
- [x] 1.2 Crear `docs/contract/logbook-inventory.md` con el contrato reconciliado de consultas y del endpoint HTTP protegido de registro; verificar rutas, casing, DTOs, envelope `Portal-Divisas`, estados HTTP y diferencias entre Java, OpenAPI y Bruno.
- [x] 1.3 Documentar el ownership de `MonitoreoClientes.bitacoraPortalDivisas` y separar las colecciones de bitácora de `Middleware`, clientes, cuestionarios y beneficios; verificar que cada dependencia tenga owner, ACL o bloqueo explícito.
- [x] 1.4 Documentar la política legacy de clasificación de PII, retención y exposición de detalles; verificar que no se copien tokens, credenciales, llaves, headers reales ni PII innecesaria a logs, métricas o fixtures.
- [x] 1.5 Documentar la hipótesis de compatibilidad MongoDB/AWS DocumentDB, consultas, agregaciones, tipos BSON e índices observados; verificar que no se hayan creado índices, validadores, colecciones ni cambios de esquema.

## 2. Boundary y composición de `logbook`

- [x] 2.1 Crear la estructura `src/modules/logbook/{application,domain,infrastructure,presentation}` usando la copia local de `src/modules/catalogs` solo como referencia; verificar con `pnpm architecture` que el dominio no dependa de NestJS, MongoDB, HTTP o infraestructura.
- [x] 2.2 Componer `LogbookModule` desde `AppModule` con tokens y adaptadores propios; verificar que la copia local de `catalogs` no se componga en runtime ni tenga imports desde `logbook`.
- [x] 2.3 Registrar la decisión de bounded context, dependencias permitidas y ACL en la documentación del módulo; verificar que una búsqueda de referencias no muestre acoplamiento directo entre `logbook` y la copia de referencia.

## 3. Dominio y aplicación

- [x] 3.1 Implementar el modelo de dominio del evento de auditoría, acciones, identidad mínima, documentos anterior/actual y reglas de tamaño/contenido; verificar invariantes con pruebas unitarias sin NestJS ni MongoDB.
- [x] 3.2 Definir puertos separados para registrar, consultar por filtros, obtener por identificador, resolver identidad y aplicar la política de auditoría; verificar que los casos de uso dependan solo de contratos.
- [x] 3.3 Implementar los casos de uso de registro, consulta filtrada y consulta por identificador, incluyendo 200/404 y clasificación de operaciones audit-required/no críticas; verificar escenarios de `specs/logbook-audit/spec.md`.
- [x] 3.4 Implementar `POST /interno/eventos-de-auditoria` como endpoint nuevo TO-BE servicio-a-servicio, con respuesta 201, errores 400/401/403/409/500/503, idempotencia y escritura exclusiva NestJS; verificar contrato, autenticación, autorización, límites de payload y ausencia de bypass mediante pruebas HTTP negativas.

## 4. Persistencia y seguridad de datos

- [x] 4.1 Agregar configuración explícita de `LOGBOOK_DB` y colección central sin exponer secretos; verificar validación de entorno para memoria, MongoDB y DocumentDB conforme a la configuración activa.
- [x] 4.2 Implementar mappers entre dominio y documento BSON para conservar la estructura legacy sin compartir documentos de infraestructura; verificar round-trip de tipos, campos opcionales y documentos anterior/actual.
- [x] 4.3 Implementar adaptadores MongoDB y DocumentDB detrás de puertos, tomando MongoDB como referencia y asumiendo compatibilidad DocumentDB durante esta iteración; verificar consultas, orden descendente, filtros, inserción y ausencia de operaciones no aprobadas.
- [x] 4.4 Implementar repositorio en memoria para `NODE_ENV=test` y pruebas de casos de uso; verificar que la suite no requiera una base externa.
- [x] 4.5 Aplicar validación, allowlist, límites de tamaño y protección contra operadores NoSQL a textos y documentos de entrada; verificar que payloads maliciosos no lleguen a persistencia ni a logs.

## 5. Presentación, seguridad y operación

- [x] 5.1 Implementar `LogBookController` para consultas legacy y `POST /interno/eventos-de-auditoria`, con DTOs, respuesta 201 de identificador y mapeo explícito al envelope `Portal-Divisas` en consultas/errores; verificar casing, headers configurables y respuestas `codigo`, `mensaje`, `folio`, `info`, `detalles` y `resultado`.
- [x] 5.2 Integrar `CorporateProxyGuard` propio y la matriz `docs/security/logbook-security-matrix.md` para allowlist de microservicios sin inventar IdP, issuer, audience, JWKS, scopes o roles; verificar token ausente/inválido, consumidor no autorizado y respuestas 401/403.
- [x] 5.3 Integrar correlación, métricas y logs estructurados para `traceId`/`requestId`; verificar redacción de tokens, credenciales, headers, PII y cuerpos sensibles.
- [x] 5.4 Documentar y probar timeouts, reintentos, degradación de auditoría no crítica y bloqueo de operaciones audit-required; verificar que una falla no genere bypass de reglas ni pérdida silenciosa de trazabilidad.

## 6. Contrato, paridad e integración

- [x] 6.1 Agregar fixtures sintéticos y pruebas de contrato para consultas, registro, errores y envelope; verificar que no contengan secretos, PII real ni headers reales.
- [x] 6.2 Agregar pruebas de paridad Java/NestJS para status, envelope, resultados permitidos, ordenamiento, filtros, latencia y correlación; verificar diferencias clasificadas y no ocultas.
- [x] 6.3 Agregar pruebas de integración contra MongoDB local y la validación aprobada de compatibilidad DocumentDB; verificar que cualquier contradicción de la hipótesis abra un gate antes del cutover.
- [x] 6.4 Ejecutar `pnpm lint`, `pnpm architecture` y `pnpm test`; verificar que el nuevo módulo funcione con la composición de Logbook.

## 7. Shadow, cutover y rollback

- [x] 7.1 Definir la matriz de elegibilidad para shadow y bloquear escrituras duplicadas no aprobadas; verificar que las solicitudes shadow sean correlacionables y no cambien ownership.
- [ ] 7.2 Preparar dashboard y evidencias de latencia, errores, duplicados, cobertura, PII y disponibilidad; verificar que las métricas apoyen la decisión sin sustituir la aprobación humana.
- [ ] 7.3 Ejecutar cutover gradual de lecturas y después del registro aprobado, conservando routing al Java legacy; verificar criterios de rollback y que la reversión no requiera borrar datos.
- [ ] 7.4 Obtener aprobación explícita de equipos funcionales, arquitectura, seguridad y datos antes de cerrar el cutover; verificar acta/evidencia y ventana de rollback.

## 8. Limpieza local de la copia `catalogs`

- [x] 8.1 Buscar imports, providers, rutas, tests, documentación y configuración de la copia local de `catalogs`; verificar cero referencias runtime y composición independiente de `logbook`.
- [x] 8.2 Confirmar que la limpieza local no representa cutover ni retiro del microservicio propietario externo; verificar que los gates operativos 7.2–7.4 de Logbook permanezcan separados.
- [x] 8.3 Eliminar por completo `src/modules/catalogs` y sus referencias locales permitidas; verificar con `pnpm build`, `pnpm test`, `pnpm architecture` y una búsqueda global sin referencias runtime a `catalogs`.

## Workflow follow-up

- Archivar el cambio únicamente después de que la implementación y los gates de migración hayan sido revisados y aprobados.
- Registrar por separado cualquier cambio de seguridad runtime, esquema, retención, índices o proveedor de identidad que quede fuera de este cambio.
