# Bitácora: inventario AS-IS y contrato reconciliado

**Estado:** assessment AS-IS y contrato TO-BE del endpoint nuevo; no habilita
cutover ni escrituras de migración.  
**Fecha de evidencia:** 2026-11-28.  
**Fuentes principales:**

- `../api-portal-divisas/src/main/java/com/baz/divisas/api/bitacora/`
- `../api-portal-divisas/src/main/java/com/baz/divisas/security/`
- `../api-portal-divisas/src/main/java/com/baz/divisas/general/`
- `../api-portal-divisas/docs/api-portal-divisas_v1.0.yaml`
- `../api-portal-divisas/properties/properties_{des,qa,pro}/APIPortalDivisas.properties`
- `../api-portal-divisas/src/test/java/com/baz/divisas/api/bitacora/`
- `../coleccion-bruno-apd/LEGACY/BITACORA/`
- MongoDB local, sólo lectura, base `MonitoreoClientes`.

> Este documento no contiene tokens, credenciales, llaves, headers reales ni
> valores de identidad obtenidos de datos. Los ejemplos de payload deben ser
> sintéticos.

## 1. Inventario funcional y técnico

### 1.1 Componentes

| Componente | Hecho | Evidencia | Interpretación | Hipótesis | Decisión pendiente | Impacto |
|---|---|---|---|---|---|---|
| Controller | Expone una consulta por rango/filtros y una consulta por identificador. | `BitacoraController.java:28-79` | La superficie HTTP legacy central de Bitácora es de lectura. | Las consultas se conservarán durante coexistencia y el registro nuevo vivirá bajo una ruta interna NestJS. | Confirmar prefijo final del gateway y política de autorización por operación. | Alta: cualquier cambio de casing rompe consumidores legacy. |
| Application/service | Registra eventos y transforma consultas a `ResponseApi`. | `BitacoraServiceImpl.java:34-239` | Registro y consulta están acoplados en un servicio síncrono. | El futuro caso de uso separará registro, consultas y política de auditoría. | Aprobar si cada consumidor requiere auditoría obligatoria o degradable. | Alta: una falla puede afectar la operación que la invoca. |
| Persistence | Inserta, consulta por filtros y obtiene por `_id`. | `BitacoraDao.java:35-227` | Se usa el driver nativo y POJO codec, no Spring Data. | El baseline de documento puede mapearse sin cambiar la colección. | Validar compatibilidad de consultas con DocumentDB en el entorno objetivo. | Alta: el orden y los filtros son parte del contrato. |
| Model | El evento contiene identidad, módulo, acción, descripción y documentos opcionales anterior/actual. | `Bitacora.java:14-108` | El modelo expone más datos en consulta individual que en lista. | La respuesta futura debe mantener minimización explícita. | Aprobar clasificación campo por campo y retención. | Alta: riesgo de PII en respuestas y registros. |
| Actions | Las acciones observadas son `CONSULTAR`, `REGISTRAR`, `EDITAR` y `ELIMINAR`. | `AccionBitacora.java:8-10` | Existe allowlist de acciones en código, pero no de módulos. | La acción será un value object/enumeración de dominio. | Definir catálogo de módulos válidos. | Media: un módulo vacío evita persistencia y cambia la trazabilidad. |
| Tests | Hay pruebas unitarias de controller, service y DAO con mocks. | `src/test/java/com/baz/divisas/api/bitacora/` | No prueban paridad endpoint a endpoint ni DocumentDB. | Se requiere una suite nueva aislada y otra de contrato. | Definir ambientes y datos sintéticos para paridad. | Alta: no hay evidencia suficiente para cutover. |
| Operation | La auditoría es síncrona y no hay evidencia de outbox, cola durable ni reintento transaccional. | Llamadas directas a `bitacora.registrar(...)`; `domain-extraction-sequence.md:21` | La consistencia y la latencia dependen del proceso solicitante. | Las políticas `audit-required` y `non-critical` se decidirán por operación. | Aprobar timeout, retry, degradación y alerta. | Alta: evitar bypass o pérdida silenciosa de trazabilidad. |

### 1.2 Consumidores de `BitacoraServiceImpl`

La búsqueda estática identificó **23 archivos productivos consumidores**, además
del controller y del propio servicio. La clasificación por contexto es:

| Contexto | Consumidores observados | Uso principal |
|---|---|---|
| `Catalogos` | `CatalogosServiceImpl` | Alta de divisa y referencia `idBitacoraAlta`. |
| `Core` | `ClientesDao`, `ConfiguracionesServiceImpl`, `PerfilDeClientesServiceImpl` | Agrupación/bloqueo de clientes y cambios de configuración. |
| `Digital` | `ConfiguracionesDigitalServiceImpl`, `CotizacionesDao` | Cambios de parametría y estatus de cotización. |
| `SIEX` | `api/siex/configuraciones/services/ConfiguracionesServiceImpl` | Registro y eliminación de configuración. |
| `TEF` | Servicios de regiones, segmentos, sucursales, límites, spreads, spots y utilerías de carga | Altas, actualizaciones, estatus y referencias `idBitacora*`. |
| `Usuarios` | `UsuariosServiceImpl` | Actualización de usuarios. |

Evidencia puntual de llamadas: `grep` sobre
`src/main/java/com/baz/divisas/api` mostró invocaciones a `registrar` y
`registrarCambioEstatus` en esos consumidores. Las llamadas pueden incluir
documentos anterior/actual y el identificador devuelto se guarda en entidades
de otros contextos, especialmente en TEF.

**Interpretación:** Bitácora es una capacidad transversal, pero no es owner de
las colecciones de clientes, configuración, divisas, límites, regiones,
segmentos, spots, cotizaciones o usuarios.  
**Impacto:** no se debe cambiar el contrato de registro ni eliminar el
servicio legacy mientras existan estas referencias.

## 2. Contrato HTTP reconciliado

### 2.1 Consultas centrales

| Método | Ruta legacy exacta | Operación | Request | Respuesta |
|---|---|---|---|---|
| `POST` | `/api/bitacora` | `getBitacoraPorFecha` | JSON `BitacoraRequest` | Envelope `ResponseApi` con lista de eventos sin documentos anterior/actual; `detalle=true` cuando existían. |
| `GET` | `/api/bitacora/{idBitacora}` | `getBitacoraPorId` | `idBitacora` string hexadecimal de 24 caracteres en TO-BE | Envelope `ResponseApi` con el evento completo cuando existe. |

El casing observado es `/api/bitacora` en minúsculas y `idBitacora` con `B`
mayúscula. No se debe normalizar a otra variante.

En el microservicio NestJS, ambas consultas requieren `token`, `x-id-acceso` y
`consumerId`. `ProxyAuthGuard` autentica `token`; `UseEncryptionV2` ejecuta
`KeysGuard` y valida `x-id-acceso` mediante el servicio corporativo antes de
leer o autorizar `consumerId`. Una ausencia, rechazo, timeout o error de red
en cualquiera de los dos controles corporativos responde `401` sin bypass. El
valor de `consumerId` debe coincidir exactamente con un identificador configurado en
`LOGBOOK_ALLOWED_CONSUMERS`; ausencia o falta de pertenencia responde `403` sin
consultar Bitácora.

#### `BitacoraRequest`

```json
{
  "idModulo": "TEF/SUCURSALES/LIMITESSUCURSAL",
  "fechaInicio": "2024-01-01",
  "fechaFin": "2024-01-31",
  "idUsuario": "synthetic-user"
}
```

Los campos documentados por OpenAPI son `idModulo`, `fechaInicio`,
`fechaFin` e `idUsuario`, todos de tipo string y sin `required` en el schema.
El DAO, sin embargo, invoca `isEmpty()` sobre los cuatro valores; un body vacío
de Bruno es evidencia de que el contrato publicado y el comportamiento
efectivo no están completamente reconciliados. Este gap debe resolverse con
pruebas contra Java antes de fijar validaciones nuevas.

#### Filtros y orden

- Siempre se agrega igualdad por `idModulo`.
- El rango se aplica sólo cuando ambas fechas no están vacías.
- En TO-BE, el rango se convierte a límites `ObjectId` con inicio inclusivo
  (`$gte`, medianoche UTC) y día siguiente exclusivo (`$lt`).
- Las consultas agregan una condición BSON `_id` de tipo `objectId`; documentos
  legacy cuyo `_id` es string quedan excluidos.
- `idUsuario` se agrega sólo cuando no está vacío.
- La consulta conserva el orden descendente por `_id`.
- No hay paginación, límite explícito ni cursor documentado.

#### Representación de identificadores AS-IS y TO-BE

La evidencia AS-IS de Java y de la colección histórica describe
`idBitacora`/`_id` como string; algunos documentos legacy pueden contener
timestamps serializados. Esa representación se conserva sin modificar, pero no
es compatible con la lectura del contrato TO-BE. Por ello no existe un registro
compartido local confiable para comparar resultados no vacíos, ordenamiento y
filtros entre ambas implementaciones.

En el microservicio NestJS, `id` del registro interno y `idBitacora` de consulta
son strings de exactamente 24 caracteres hexadecimales (`0-9`, `a-f`, sin
distinción de mayúsculas). La frontera HTTP conserva el string, mientras que
la persistencia almacena `_id` como BSON `ObjectId`. Timestamps, strings de
otros formatos y documentos `_id` string no se convierten ni se leen; se
rechazan con `400` cuando se reciben como identificadores.

La diferencia de identidad es una decisión de migración aprobada: Java legacy
usaba un `timestamp` como PK efectiva y NestJS usa un `ObjectId` autogenerado.
No se ejecuta backfill, conversión ni unión sintética de identificadores para
fabricar paridad de resultados.

### 2.2 Envelope y estados

`ResponseApi` serializa, cuando tienen valor, los campos:
`codigo`, `mensaje`, `folio`, `info`, `detalles` y `resultado`. `httpStatus`
es interno y no se serializa. Los códigos se construyen con el patrón
`{status}.Portal-Divisas.{status}` en `EstatusResponse`/`Constant`.

| Caso | Estado observado/documentado | Mensaje/código |
|---|---:|---|
| Consulta con información | `200` | `OK`; `resultado` contiene lista o evento. |
| Consulta sin información | `404` | `SIN_RESULTADOS`; detalle público equivalente a “No existe información.” |
| Petición inválida | `400` | Declarado en OpenAPI; la validación efectiva del body requiere reconciliación. |
| `token` ausente o inválido | `401` | `ProxyAuthGuard` rechaza antes de leer `consumerId`; el envelope público no revela causa interna. |
| `x-id-acceso` ausente, inválido o servicio no disponible | `401` | `KeysGuard` rechaza sin bypass ni ejecución del caso de uso. |
| `consumerId` ausente o no permitido | `403` | La allowlist local rechaza antes de ejecutar consultas o escrituras. |
| Falla no controlada | `500` | Declarado en OpenAPI y sujeto al handler global. |

### 2.3 Bruno versus Java versus OpenAPI

| Fuente | Hallazgo | Diferencia/gap |
|---|---|---|
| Java mapping | `GET /api/bitacora/{idBitacora}` y `POST /api/bitacora`. | No hay endpoint de registro HTTP. |
| OpenAPI | Declara `200/400/401/403/404/500` para ambas consultas y seguridad `Bearer`. | No fija campos requeridos de `BitacoraRequest` ni el shape concreto de `resultado`. |
| Bruno | `LEGACY/BITACORA/004-getBitacoraPorId.yml` y `005-getBitacoraPorFecha.yml`; usa `Authorization: Bearer {{jwt}}` como variable. | La consulta por fecha envía `{}`, lo que contradice el uso de `isEmpty()` sin null-check en DAO. |
| Consumidores internos | Invocan métodos Java directamente. | No existe contrato HTTP legacy para reemplazar esas llamadas. |

### 2.4 Registro interno legacy

El legacy registra mediante overloads internos:

- `registrar(AccionBitacora, String, Object, Object)` y variante sin documentos.
- `registrar(AccionBitacora, String, Object, Object, UpdateResult)`, que sólo
  registra si `modifiedCount > 0`.
- `registrarCambioEstatus(AccionBitacora, String, boolean)`, que añade
  `ACTIVO` o `INACTIVO`.

No se encontró `@PostMapping` de registro ni una ruta Bruno para registrar.
Estas llamadas no son evidencia de un contrato HTTP legacy y no se deben
reemplazar automáticamente durante la coexistencia.

### 2.5 Registro nuevo TO-BE del microservicio NestJS

Esta ruta es una capacidad nueva del microservicio y **no representa una ruta
existente de Java**:

| Método | Ruta | Propósito | Owner de escritura |
|---|---|---|---|
| `POST` | `/interno/eventos-de-auditoria` | Registrar un evento enviado por otro microservicio autorizado. | Exclusivamente `microservice-dvs-logbook`. |

#### Request

```json
{
  "claveIdempotencia": "synthetic-operation-001",
  "idUsuario": "synthetic-user",
  "idModulo": "TEF/DIVISAS",
  "tipoAccion": "EDITAR",
  "descripcion": "Cambio sintético de estado",
  "nombre": "Synthetic",
  "apellidoPaterno": "Tester",
  "datosAnteriores": { "active": false },
  "datosActuales": { "active": true }
}
```

Contrato de entrada:

- `claveIdempotencia`, `idUsuario`, `idModulo`, `tipoAccion` y `descripcion`
  son obligatorios.
- `tipoAccion` se limita a `CONSULTAR`, `REGISTRAR`, `EDITAR` y `ELIMINAR`.
- `datosAnteriores` y `datosActuales` son documentos opcionales y no tienen un
  esquema de negocio global: pueden contener las propiedades que requiera cada
  módulo. Sólo se aplican las validaciones estructurales y de seguridad; no se
  acepta contenido interpretable como operador NoSQL.
- `nombre`, `apellidoPaterno` y `apellidoMaterno` son opcionales.
- `correlationId` se obtiene automáticamente del contexto de la solicitud y
  enviarlo en el body responde `400`.
- La identidad funcional se toma de `idUsuario` y nombres validados. El
  `consumerId` autorizado sólo autentica, autoriza y delimita la idempotencia.
- `id` no se recibe: MongoDB/DocumentDB genera `_id` y el servicio devuelve su
  representación hexadecimal.
- Límites iniciales: textos hasta 4,000 caracteres, documentos hasta 65,536
  caracteres serializados, profundidad máxima 8 y hasta 1,000 campos/items.

#### Response y errores

| Caso | HTTP | Regla |
|---|---:|---|
| Evento persistido | `201` | Devuelve `{ "id": "<identificador>" }`; no expone documentos sensibles. |
| Payload inválido | `400` | No persiste ni registra el body completo. |
| Credencial ausente o inválida | `401` | El guard corporativo rechaza antes de leer `consumerId` y antes del caso de uso. |
| `consumerId` ausente o no autorizado | `403` | La allowlist local rechaza sin consultar ni modificar datos. |
| `consumerId + claveIdempotencia` ya utilizados | `409` | No crea una segunda escritura; conserva trazabilidad del conflicto. |
| Falla de persistencia | `500` | Error interno compatible sin detalles de infraestructura. |
| Servicio no disponible/timeout | `503` | Respuesta operativa compatible; no habilita bypass del consumidor. |

#### Idempotencia, PII y seguridad

El primer uso de `consumerId + claveIdempotencia` crea el evento. La misma
combinación no genera una segunda escritura y responde `409`; la misma clave
puede usarse por consumidores autorizados distintos.

Sólo microservicios registrados y autorizados por el mecanismo corporativo
pueden invocar la ruta. Las tres operaciones de Bitácora requieren `token`,
`x-id-acceso` y el header fijo `consumerId`. Los dos primeros controles son
corporativos y el último es autorización local; su valor se compara exactamente contra
`LOGBOOK_ALLOWED_CONSUMERS`. La lista concreta de consumidores no se documenta
ni registra; no se inventan IdP, issuer, audience, JWKS, scopes o roles.

Tokens, credenciales, llaves, headers reales, cuerpos completos y PII no
necesaria están prohibidos en logs, métricas, fixtures y trazas. La frontera
`RedactingLogger` descarta mensajes sensibles emitidos por `@gs/crypto@0.1.1`;
si la redacción no puede verificarse después de una actualización, el flujo
queda bloqueado como gate de seguridad. Se conserva
`correlationId`/`requestId`/`traceId` conforme al adaptador corporativo.

## 3. Seguridad AS-IS y trazabilidad

| Tema | Hecho/evidencia | Interpretación e impacto |
|---|---|---|
| Protección de `/api/**` | `WebSecurityConfig.java:72-83` exige `ROLE_DIVISAS_PORTAL`; endpoints públicos no incluyen Bitácora. | Las dos consultas requieren autenticación y autorización global. |
| JWT | `AuthTokenFilter.java:41-83` extrae JWT, valida firma/expiración y carga el principal; además compara IP y User-Agent. | No se debe inferir un IdP, issuer, audience, JWKS o scopes no demostrados. |
| Contexto del evento | El filtro toma `x-id-usuario` y `x-id-modulo` para el principal. | El módulo y usuario del evento dependen del contexto de sesión; se requiere contrato equivalente. |
| 401 | `AuthEntryPointJwt.java:23-46`. | Debe conservarse una respuesta pública compatible sin token ni causa sensible. |
| 403 | `AuthAccessDeniedHandler` y regla de autorización global. | Debe probarse que no se consulta ni modifica información antes del rechazo. |
| CORS/CSRF/sesión | CORS wildcard con credenciales, CSRF deshabilitado, sesión stateless. | Es evidencia AS-IS, no una decisión TO-BE. Cualquier endurecimiento requiere aprobación. |
| Headers/logs | `LogApp` limpia caracteres de control, pero el flujo legacy debe revisarse para evitar cuerpos, PII o credenciales. | No copiar logs reales; conservar sólo `traceId`/`requestId` y metadatos mínimos. |

El destino conserva los headers corporativos configurables `token` y
`x-id-acceso`, y agrega el contrato fijo de `consumerId`. Se acepta como premisa
aprobada que el proxy elimina cualquier valor entrante de ese header, autentica
al consumidor y lo reinserta posteriormente. El repositorio no configura ni
verifica esa conducta. `AuditConsumerGuard` autentica primero y sólo después
autoriza el valor contra la allowlist.

## 4. Ownership y límites de datos

### 4.1 Persistencia central

La configuración Java declara `MONITOREOCLIENTESBD` y `BITACORACOLECCION` con
valores legacy `MonitoreoClientes` y `bitacoraPortalDivisas`. MongoDB local
confirmó la existencia de esa colección. El owner formal de escritura no está
demostrado en el código; se clasifica como **pendiente de aprobación de
Auditoría/Datos**.

| Colección/capacidad | Owner confirmado | Consumidores/evidencia | ACL o bloqueo |
|---|---|---|---|
| `MonitoreoClientes.bitacoraPortalDivisas` | No confirmado formalmente; candidato natural: Bitácora/Auditoría. | `BitacoraDao`; consumidores internos vía `BitacoraServiceImpl`. | `logbook` sólo debe acceder mediante su puerto; no dual-write. |
| Bitácoras de `Middleware` (notificaciones, caja, operación, enrolamiento, rechazos y otras observadas) | No confirmado por este assessment. | Propiedades Java y colecciones locales; no son `BitacoraDao`. | Bloqueado el acceso directo desde `logbook`; requiere owner y ACL. |
| Bitácoras de clientes | Core/operación pendiente. | `ClientesDao` y propiedades de Middleware. | No compartir documento ni repositorio con Bitácora central. |
| Bitácoras de cuestionarios | Core/operación pendiente. | `CertificacionDao` y propiedades/configuración de cuestionarios. | Contrato/ACL explícito; no lectura directa desde `logbook`. |
| Bitácoras de beneficios/cupones | Core/beneficios pendiente. | Propiedades de Middleware y servicios de beneficios. | Bloqueado hasta resolver owner y retención. |
| `Autenticacion`/bitácoras de llaves | Seguridad/IAM pendiente. | Configuración de seguridad y colecciones de llaves. | Fuera del bounded context; nunca copiar a eventos o fixtures. |

La inspección local mostró que las colecciones reales pueden ser más amplias que
la configuración histórica versionada. Esto confirma que nombres parecidos no
implican ownership compartido.

## 5. PII, retención y exposición

### 5.1 Datos observados

El modelo y la inserción pueden conservar:

- `idUsuario`, `nombre`, `apellidoPaterno`, `apellidoMaterno`;
- `idModulo`, `tipoAccion`, `descripcionAccion`;
- documentos BSON `datosAnteriores` y `datosActuales`.

La consulta por lista marca `detalle` si hay documentos anterior/actual y luego
los elimina antes de serializar. La consulta por identificador devuelve el
objeto sin esa minimización explícita. `BitacoraServiceImpl` también puede
enviar el objeto completo a `LogApp` si no existe módulo válido. Esto es un
riesgo de exposición que debe corregirse en la política futura, no mediante una
reinterpretación silenciosa del contrato en esta fase.

### 5.2 Política documentada para migración

| Clase | Regla de assessment |
|---|---|
| Identidad mínima | Usar identificador técnico mínimo; nombres y apellidos requieren justificación funcional. |
| Descripción | Allowlist y límite antes de persistir; nunca incluir tokens, credenciales, llaves o headers. |
| Estado anterior/actual | BSON estructurado, minimizado por caso de uso y sin claves de operador; no incluir secretos ni PII innecesaria. |
| Respuestas | La lista no expone documentos de detalle; el detalle individual requiere aprobación de exposición. |
| Logs/métricas/trazas | Sólo `traceId`/`requestId`, operación, estado y latencia; nunca cuerpos completos, tokens, credenciales, headers o PII no necesaria. |
| Fixtures | Datos sintéticos y marcadores no reales; prohibidos secretos, headers reales y PII real. |
| Retención | No hay TTL ni política cuantitativa demostrada; mantener como gate de Datos/Auditoría antes de persistir nuevos flujos. |

No se afirma una política legacy de retención porque no existe evidencia
versionada suficiente. La decisión pendiente incluye plazo, legal hold,
purga, acceso de soporte y clasificación de cada campo.

## 6. Persistencia MongoDB/DocumentDB

### 6.1 Evidencia local de sólo lectura

La consulta MCP a `mongodb://localhost:27019` se ejecutó sin operaciones de
escritura. En `MonitoreoClientes.bitacoraPortalDivisas` se observó:

- 32 documentos;
- `_id` como string con formato temporal generado por `LocalDateTime`;
- campos string `idModulo`, `idUsuario`, `nombre`, apellidos,
  `tipoAccion` y `descripcionAccion`;
- documentos opcionales `datosAnteriores` y `datosActuales`;
- tipos numéricos y strings anidados en una muestra de documentos de detalle;
- índice clásico `_id_` (`{ "_id": 1 }`) y ningún índice de búsqueda;
- la inferencia de schema provino de muestra; no se reportó un validador
  `$jsonSchema` activo.

Los valores de identidad y descripción de la muestra se omitieron de este
documento.

### 6.2 Consultas y compatibilidad

La consulta legacy usa únicamente `match`, igualdad, rango `gte/lte` y
`sort(descending("_id"))`; la consulta individual usa igualdad por `_id`.
No se observaron `$where`, `$function`, `$lookup`, `$text`, transacciones,
upserts, índices creados por aplicación, TTL ni agregaciones avanzadas.

La hipótesis de esta iteración es que estas operaciones son compatibles con
MongoDB y AWS DocumentDB. Es una **hipótesis**, no una certificación. Debe
abrirse un gate si las pruebas de plataforma contradicen:

1. comparación lexicográfica del `_id` string;
2. filtros de rango temporal;
3. orden descendente;
4. codec de documentos BSON opcionales;
5. comportamiento de errores e inserción;
6. límites de tamaño y caracteres de documentos.

### 6.3 No cambios realizados

Durante este assessment no se crearon ni eliminaron colecciones, índices,
validadores o documentos. Tampoco se modificaron permisos, esquema, TTL,
backfills ni datos de producción.

### 6.4 Evidencia de compatibilidad del cambio de payload

El 2026-12-01 se validó contra el MongoDB local configurado para desarrollo,
usando únicamente una colección temporal en la base `test` que fue eliminada al
terminar la prueba:

- la inserción sin `_id` generó `ObjectId` y valores hexadecimales de 24
  caracteres;
- el índice único compuesto `consumerId + claveIdempotencia` permitió la misma
  clave para consumidores distintos;
- el mismo consumidor y clave produjo el error de clave duplicada;
- la colección histórica `MonitoreoClientes.bitacoraPortalDivisas` sólo se
  inspeccionó; no se modificó y conserva sus documentos legacy.

La compatibilidad con DocumentDB se mantiene como supuesto aprobado para las
operaciones implementadas, con autorización corporativa de AWS Cloud declarada
por el solicitante. Esta evidencia no sustituye una validación específica del
ambiente objetivo si la plataforma reporta una contradicción. La prueba local
usa únicamente una colección temporal sintética y nunca modifica la colección
histórica `MonitoreoClientes.bitacoraPortalDivisas`.

## 7. Gaps, gates y rollback

### Gaps abiertos

1. Owner formal y ACL de `MonitoreoClientes.bitacoraPortalDivisas`.
2. Inventario operativo y transición coordinada de consumidores hacia el
   header `consumerId`.
3. Requisitos efectivos de `BitacoraRequest` y divergencia del body `{}` de Bruno.
4. Clasificación de operaciones audit-required/no críticas, timeout y retry.
5. Política aprobada de PII, retención, detalle individual y purga.
6. Paridad Java/NestJS contra tráfico controlado; la compatibilidad DocumentDB
   se asume aprobada y cualquier contradicción abre un gate.
7. Criterios cuantitativos de latencia, error, duplicidad y disponibilidad.

### Gate de migración

No se autoriza dual-write, shadow con escrituras, cambio de owner ni cambio de
seguridad hasta cerrar los gaps anteriores y obtener aprobación funcional,
arquitectura, seguridad y datos. La copia local de `catalogs` no es un owner ni
un consumidor y su limpieza se valida como una actividad independiente de
composición local.

### Rollback

El despliegue del contrato `consumerId` se realiza por versión y routing. Antes
de dirigir tráfico se inventariarán los consumidores y se cargarán únicamente
sus identificadores canónicos aprobados en `LOGBOOK_ALLOWED_CONSUMERS`. Durante
la transición se observan tasas de éxito, `401/403`, errores y latencia con
`traceId`/`requestId`, sin registrar identidades ni la allowlist.

El comportamiento confirmado del proxy —eliminar cualquier `consumerId`
entrante, autenticar y reinsertar el header confiable— es una premisa aprobada,
no un gate adicional ni una configuración gestionada por este repositorio.

Ante un aumento inesperado de `401/403`, errores, latencia o pérdida de paridad,
el rollback consiste en regresar el routing o la versión del servicio. La
versión anterior puede ignorar el header adicional. No se eliminan eventos, no
se ejecuta backfill y no se modifica
`MonitoreoClientes.bitacoraPortalDivisas`; se conservan correlación, evidencia
de fallas y ownership original. Este procedimiento no autoriza por sí mismo el
cutover ni el retiro de consumidores.
