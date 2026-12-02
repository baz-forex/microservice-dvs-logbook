# Design

## Context

El monolito Java expone `/api/bitacora` para consultar `MonitoreoClientes.bitacoraPortalDivisas` y usa `BitacoraServiceImpl` como servicio síncrono de auditoría desde varios módulos. El repositorio destino compuso inicialmente una copia local de `CatalogsModule` como referencia, pero esa copia no pertenece funcionalmente al microservicio. El destino conserva capacidades transversales de envelope, correlación, métricas, proxy, cifrado y persistencia MongoDB/DocumentDB, además del contrato específico de Bitácora.

La propuesta y `specs/logbook-audit/spec.md` definen el comportamiento a preservar. Este diseño divide el trabajo en un baseline documental y una implementación aislada posterior; la copia local de `catalogs` se desacopla y elimina después de verificar la composición independiente de `logbook`. El Java legacy, los datos compartidos y la seguridad existente fuera de `logbook` no se modifican.

## Goals / Non-Goals

**Goals:**

- Crear posteriormente un módulo `logbook` autónomo con `presentation -> application -> domain <- infrastructure`.
- Separar el registro interno de auditoría de las consultas HTTP y de las bitácoras propiedad de otros contextos.
- Encapsular MongoDB/DocumentDB mediante puertos y mappers, con configuración `LOGBOOK_DB` y colección central explícita.
- Preservar el envelope, casing, filtros, ordenamiento, estados HTTP y headers corporativos demostrados por Java/Bruno.
- Habilitar pruebas de paridad, shadow, observabilidad y rollback antes de cualquier cutover.
- Usar la copia local de `catalogs` solo como patrón de referencia y eliminarla como limpieza local, sin representar el retiro del microservicio propietario.
- Implementar `logbook` en fases posteriores al baseline, con pruebas aisladas y puertos propios.

**Non-Goals:**

- Durante la fase 1 no crear runtime, escribir datos ni cambiar configuración de seguridad; esa fase sólo produce el assessment y sus gates.
- No decidir ni cambiar el proveedor de identidad, issuer, audience, JWKS, scopes, roles o algoritmo de firma. La seguridad de `logbook` sólo puede usar adaptadores corporativos demostrados.
- No leer directamente colecciones de `Middleware`, `Core`, `TEF`, `Digital`, `SIEX` o `Autenticacion` sin ownership y ACL aprobados.
- No ejecutar migración/backfill de datos, dual-write no aprobado, cambios de esquema, creación de índices/validadores/TTL ni cambios de permisos fuera del módulo `logbook`.
- No modificar ni eliminar el microservicio propietario externo de Catálogos; la copia local puede eliminarse después de verificar que no tenga dependencias runtime necesarias.

## Decisions

### 1. Boundary independiente para `logbook`

`logbook` tiene su propio módulo y modelos de dominio. La copia local de
`catalogs` no se compone en `AppModule` ni se importa desde `logbook`; no se
comparten entidades, DTOs, repositorios, guards ni controladores internos.

**Alternativas consideradas:**

- Mantener `CatalogsModule` compuesto localmente: descartado porque publicaría
  una capability fuera de alcance y mantendría una dependencia artificial.
- Crear un servicio transversal sin bounded context: descartado porque Bitácora tiene persistencia, contrato y ownership propios.

### 2. Separar endpoint protegido, puertos de aplicación y ACL

La capability expondrá el endpoint nuevo TO-BE `POST /interno/eventos-de-auditoria` para registro servicio-a-servicio. No reemplaza una ruta HTTP Java porque el legacy no tiene una ruta de registro. El controlador sólo traducirá el contrato a puertos de aplicación; el dominio/aplicación mantendrá operaciones independientes para registrar eventos, consultar por filtros, obtener por identificador y resolver identidad/auditoría. Ningún consumidor llamará directamente a la infraestructura.

**Alternativas consideradas:**

- Reutilizar puertos de la copia de Catálogos: descartado por acoplamiento al
  módulo de referencia y porque no representa el contrato HTTP servicio-a-servicio requerido.
- Hacer que cada consumidor escriba directamente MongoDB: descartado por pérdida de ownership, validación y trazabilidad.

### 3. Persistencia central configurable y compatible

El adaptador futuro usará el engine configurado (`mongodb` o `documentdb`), `LOGBOOK_DB` y una clave de colección específica. El documento de persistencia se mapeará explícitamente desde el modelo de dominio; no se expondrán documentos Mongo como modelos compartidos.

Para esta iteración se toma MongoDB como referencia válida y se asume compatibilidad completa con AWS DocumentDB para las operaciones previstas. La estructura observada de `bitacoraPortalDivisas` será el baseline. La implementación de adaptadores puede prepararse en código después de la fase 1, pero no habilita escrituras contra datos compartidos ni cambios de esquema. Si una validación posterior contradice esta hipótesis, se abrirá un gate de migración antes del cutover. Cualquier transformación, índice, validator, TTL o backfill requerirá una decisión de datos separada.

**Alternativas consideradas:**

- Compartir la base o colección de otro contexto: descartado por ownership y riesgo de acoplamiento.
- Introducir una nueva forma de documento antes del baseline: descartado porque rompería la paridad y dificultaría rollback.

### 4. Presentación legacy-compatible y registro HTTP protegido

La consulta central conservará las rutas `/api/bitacora` y `/api/bitacora/{idBitacora}` cuando el contrato reconciliado lo confirme. Los DTOs validarán forma y tipos; el dominio protegerá invariantes y la capa de presentación mapeará errores al envelope `Portal-Divisas`.

El registro interno se expondrá mediante `POST /interno/eventos-de-auditoria`, protegido por comunicación servicio-a-servicio y allowlist de microservicios registrados. Devuelve `201` con el identificador; usa `400/401/403/409/500/503` según la matriz de seguridad. El contrato, idempotencia, límites de payload, PII y clasificación de operación deben probarse antes de habilitar consumidores. No será una ruta pública ni una vía para omitir la autorización corporativa.

**Alternativas consideradas:**

- Diseñar un API REST nuevo y versionado incompatible: descartado para la primera iteración por riesgo de consumidores legacy.
- Exponer directamente el método interno de registro sin endpoint/contrato: descartado porque impediría controlar autenticación, payload y trazabilidad del consumidor.

### 5. Seguridad y observabilidad por adaptadores corporativos

Los handlers estarán protegidos por el guard corporativo configurado para `LogBookController`, manteniendo `token` y `x-id-acceso` configurables, 401/403, redacción y correlación. La semántica final de JWT/identidad se determinará contra el contrato aprobado; no se copiarán supuestos de Spring Security ni se inventará un IdP.

Cada operación emitirá métricas y logs estructurados con `traceId`/`requestId`, sin tokens, headers reales, cuerpos sensibles ni PII innecesaria.

**Alternativas consideradas:**

- Copiar literalmente `WebSecurityConfig`: descartado porque el destino usa adaptadores corporativos y la evidencia no demuestra issuer/JWKS/revocación.
- Permitir rutas sin guard durante shadow: descartado porque la migración no puede crear un bypass.

### 6. Strangler Fig con lectura primero

La migración se dividirá en baseline y contrato, implementación aislada, pruebas, shadow de lecturas, cutover gradual, reconciliación y retiro. Las escrituras de auditoría y referencias `idBitacora*` permanecerán bajo ownership Java hasta aprobar consistencia e idempotencia. Las métricas de latencia, error, duplicidad y cobertura serán evidencia de apoyo; la decisión final de cutover y rollback corresponderá explícitamente a los equipos humanos responsables.

El rollback será de routing y configuración, no de borrado de datos. La
limpieza de la copia local de `catalogs` solo podrá ejecutarse después de
demostrar que `logbook` no depende de ella; no requiere cutover ni rollback del
microservicio propietario externo de Catálogos.

**Alternativas consideradas:**

- Cutover total de una sola vez: descartado por superficie transversal y falta de contrato de retención/PII.
- Dual-write automático: descartado hasta contar con idempotencia, reconciliación y ownership aprobados.

## Risks / Trade-offs

- **[PII en documentos anteriores/actuales]** → clasificar campos, minimizar respuestas, redactar logs y obtener aprobación de retención antes de persistir nuevos datos.
- **[Auditoría síncrona puede aumentar latencia]** → medir latencia por operación, definir timeout y política audit-required/no crítica antes de cutover.
- **[Solo `_id_` observado como índice local]** → validar explain y volumen en el entorno objetivo; no crear índices durante assessment.
- **[Hipótesis de compatibilidad completa MongoDB/DocumentDB]** → mantenerla como supuesto de esta iteración y abrir un gate si las pruebas de plataforma la contradicen.
- **[Autorización legacy amplia por prefijo]** → construir matriz de paridad 401/403 y no ampliar permisos sin aprobación.
- **[Divergencia entre OpenAPI, mappings y runtime]** → reconciliar Java, Bruno, fixtures y tráfico controlado antes de fijar el contrato.
- **[Bitácoras con nombre similar pertenecen a otros dominios]** → mantener catálogo de ownership y ACL; prohibir accesos directos desde `logbook`.
- **[Eliminar `catalogs` demasiado pronto]** → convertir su retiro en gate final con búsqueda de referencias, prueba de composición independiente y aprobación explícita.

## Migration Plan

1. Completar el assessment AS-IS, contrato `logbook-inventory.md`, ownership, seguridad, retención, PII y criterios de rollback.
2. Aprobar el bounded context y crear `src/modules/logbook` usando la copia local de Catálogos solo como referencia.
3. Implementar puertos, dominio, mappers, adaptadores de persistencia, presentación y observabilidad con pruebas aisladas; sin escribir datos compartidos durante el assessment.
4. Ejecutar pruebas unitarias, arquitectura, contrato, seguridad negativa, integración MongoDB/DocumentDB y paridad contra Java.
5. Desplegar en modo controlado; ejecutar shadow únicamente cuando la política evite escrituras duplicadas y se correlacionen resultados.
6. Hacer cutover gradual de lecturas y después de los flujos de registro aprobados, vigilando errores, latencia, duplicados, PII y métricas.
7. Mantener rollback al Java legacy hasta cumplir estabilidad, reconciliación de datos y aprobación funcional/arquitectónica.
8. Buscar imports, providers, rutas, tests, configuración y documentación de la copia local de `catalogs`; con cero dependencias runtime, eliminarla como limpieza de este repositorio. Los gates de cutover productivo aplican únicamente a `logbook`.

## Open Questions

- Confirmación documental de los consumidores y el contrato del endpoint HTTP protegido durante coexistencia.
- Confirmación documental de la política legacy de retención, clasificación de PII y owner formal de `MonitoreoClientes`.
- Evidencia de plataforma que mantenga o contradiga la hipótesis de compatibilidad MongoDB/DocumentDB.
- Criterios cuantitativos de latencia, error, duplicidad y ventana de rollback como evidencia de apoyo; la aprobación final pertenece a los equipos humanos responsables.
