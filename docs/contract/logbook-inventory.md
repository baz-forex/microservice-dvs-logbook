# Bitácora: inventario AS-IS y contrato reconciliado

**Estado:** assessment AS-IS y contrato TO-BE del endpoint nuevo, con una
propuesta de coordinación reutilizable para consumidores; no habilita cutover
ni escrituras de migración.

**Publicación candidata:** contrato `Portal-Divisas-Configuraciones-Bitacora`
v1.0.0, APROBADO.

**Fecha de evidencia:** 2026-11-28.

**Fuentes principales:**

- `../api-portal-divisas/src/main/java/com/baz/divisas/api/bitacora/`
- `../api-portal-divisas/src/main/java/com/baz/divisas/security/`
- `../api-portal-divisas/src/main/java/com/baz/divisas/general/`
- `../api-portal-divisas/docs/api-portal-divisas_v1.0.yaml`
- `../api-portal-divisas/properties/properties_{des,qa,pro}/APIPortalDivisas.properties`
- `../api-portal-divisas/src/test/java/com/baz/divisas/api/bitacora/`
- `../coleccion-bruno-apd/LEGACY/BITACORA/`
- `../coleccion-bruno-apd/BITÁCORA/RECONCILIACIONES/` (carpeta creada; los
  requests de los nuevos endpoints quedan pendientes de habilitación)
- `docs/portal-divisas-configuraciones-v1_0.yaml` (contrato actual del
  proyecto, Swagger/OpenAPI 2.0, `info.version: 1.0.0`)
- `docs/siex-bitacora-audit-technical-functional-spec.md` (propuesta funcional
  y técnica para la integración reutilizable; primer consumidor de referencia:
  SIEX)
- MongoDB local, sólo lectura, base `MonitoreoClientes`.

> Este documento no contiene tokens, credenciales, llaves, headers reales ni
> valores de identidad obtenidos de datos. Los ejemplos de payload deben ser
> sintéticos.

## Estado canónico de la migración de identificadores

El contrato ejecutable nuevo acepta únicamente `x-id-consumidor` y
`x-id-correlacion` como identidad y correlación; `x-id-solicitud` y
`x-id-traza` son headers opcionales de diagnóstico. Sus campos técnicos de
persistencia son `idConsumidor` e `idCorrelacion`. Los nombres `consumerId`,
`x-correlation-id`, `x-request-id`, `x-trace-id` y `correlationId` se conservan
únicamente en las secciones que citan evidencia histórica. No existe fallback,
alias de transporte, dual-write ni backfill.
Los documentos históricos sin campos canónicos quedan fuera de las consultas
nuevas y no se transforman.

## 0. Gobernanza y fuentes de autoridad

### 0.0 Registro de aprobación y control de cambios

Este inventario es el punto de aprobación del contrato versionado. La versión
normativa candidata es:

| Campo                            | Valor                                                                 |
| -------------------------------- | --------------------------------------------------------------------- |
| Identificador                    | `Portal-Divisas-Configuraciones-Bitacora`                             |
| Versión                          | `1.0.0`                                                               |
| Documento normativo              | `docs/contract/logbook-inventory.md`                                  |
| Especificación de máquina        | `docs/portal-divisas-configuraciones-v1_0.yaml` (Swagger/OpenAPI 2.0) |
| Especificación técnica funcional | `docs/siex-bitacora-audit-technical-functional-spec.md`               |
| Estado                           | `CANDIDATA_PARA_APROBACION`                                           |
| Aprobador funcional/técnico      | Pendiente de registro explícito en este documento                     |
| Fecha de aprobación              | Pendiente                                                             |

La aprobación se registra agregando una entrada firmada por el responsable en
la tabla siguiente. No se deben registrar nombres personales, correos,
tokens, headers reales ni otra PII.

| Versión | Decisión                | Fecha     | Referencia de decisión                  | Alcance                                                                                                                       |
| ------- | ----------------------- | --------- | --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `1.0.0` | Pendiente de aprobación | Pendiente | Pendiente de completar por el aprobador | Endpoints, modelos, headers, estados, errores, idempotencia, seguridad, compatibilidad y ejemplos sintéticos de este contrato |

Después de aprobar `1.0.0`, cualquier cambio que altere rutas, métodos, casing,
headers, modelos, envelope, estados, códigos HTTP, semántica de idempotencia,
controles de seguridad o compatibilidad debe cumplir una de estas opciones:

1. publicar una nueva versión del contrato y actualizar el YAML, la
   especificación técnica funcional y las pruebas de contrato; o
2. documentar y aprobar una decisión de compatibilidad que demuestre que el
   cambio es aditivo y no altera consumidores existentes.

No se consideran cambios compatibles silenciosos: renombrar campos, retirar
campos, cambiar obligatoriedad, cambiar casing, reutilizar una clave de
idempotencia con otra semántica, modificar el envelope o degradar un control
`401`/`403`. Toda versión nueva debe incluir estrategia de coexistencia y
rollback.

### 0.0.1 Índice de cobertura para aprobación

| Elemento requerido  | Ubicación normativa                                         | Verificación                                                                                                                                    |
| ------------------- | ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Endpoints           | Secciones 2.1, 2.5 y 2.6                                    | Métodos, rutas, casing, owner y estado vigente/propuesto están clasificados                                                                     |
| Modelos             | Secciones 2.1, 2.5 y YAML `definitions`                     | Requests, eventos, respuestas y envelope tienen nombres y ejemplos sintéticos                                                                   |
| Headers             | Secciones 2.1, 2.5, 3 y YAML `x-security`                   | `token`, `x-id-acceso`, `x-id-consumidor`, `x-id-correlacion`, `x-id-solicitud` y `x-id-traza`; los nombres legacy sólo son evidencia histórica |
| Estados             | Sección 2.2 y especificación SIEX, sección 5                | HTTP, estados de coordinación y transición terminal están descritos                                                                             |
| Errores             | Sección 2.2 y especificación SIEX, sección 13.6             | Envelope, catálogo público, retry y reconciliación están definidos                                                                              |
| Idempotencia        | Sección 2.5 y especificación SIEX, secciones 3 y 8          | Clave compuesta, huella, repetición compatible y conflicto están definidos                                                                      |
| Seguridad           | Sección 3 y `docs/security/logbook-security-matrix.md`      | Autenticación, allowlist, orden de guards, redacción y prohibición de bypass                                                                    |
| Compatibilidad      | Secciones 2.3, 4, 6 y 7                                     | Java/Bruno, casing, envelope, identificadores, gaps y rollback están clasificados                                                               |
| Ejemplos sintéticos | Secciones 2.1 y 2.5, especificación SIEX sección 1.1 y YAML | No contienen tokens, headers reales, PII ni documentos de producción                                                                            |

### 0.1 Responsables

| Responsabilidad                          | Responsable o fuente                                                       | Estado                                                                                                                                                                                                         | Regla de evidencia                                                                                                                              |
| ---------------------------------------- | -------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Owner técnico de Bitácora                | Monitoreo de operaciones, Área del Corporativo                             | Declarado por el solicitante                                                                                                                                                                                   | La responsabilidad técnica y las decisiones de ownership deben coordinarse con esta área.                                                       |
| Representantes de consumidores iniciales | Correo corporativo oficial con la designación de cada área o funcionalidad | Fuente declarada; nombres no replicados en el repositorio                                                                                                                                                      | El correo corporativo es la fuente de los representantes. Este repositorio no copia nombres, direcciones ni otra PII.                           |
| Fuente oficial normativa del contrato    | OpenAPI v2.0 de Bitácora                                                   | La especificación actual del proyecto es `docs/portal-divisas-configuraciones-v1_0.yaml` (Swagger/OpenAPI 2.0, versión de información `1.0.0`); la versión normativa final aún requiere aprobación/publicación | La versión publicada y aprobada de OpenAPI v2.0 será la referencia única para rutas, esquemas, respuestas, seguridad y compatibilidad aprobada. |

El owner técnico es responsable de coordinar la reconciliación del contrato y
de aprobar, junto con las áreas correspondientes, los cambios que afecten a
consumidores. La designación de representantes se conserva en el canal
corporativo indicado; no se inventan ni se duplican identidades en el código,
la documentación pública, fixtures o logs.

El archivo `docs/portal-divisas-configuraciones-v1_0.yaml` es el contrato
actual documentado del proyecto. Su existencia no cierra por sí sola la
reconciliación contra Java/Bruno ni convierte las propuestas de coordinación
en endpoints vigentes.

La especificación técnica funcional de SIEX es una fuente de diseño y
requisitos para el contrato reutilizable, pero permanece en estado de
propuesta. No sustituye a Java/Bruno para el contrato vigente ni a OpenAPI
v2.0 para la fuente normativa final.

### 0.2 Separación de estados contractuales

La documentación actual distingue los estados siguientes. Una decisión
propuesta no se considera parte del contrato vigente hasta que sea validada
contra Java/Bruno y quede incorporada en la versión publicada de OpenAPI v2.0.

| Estado                   | Qué representa en este documento                                                                                                                                                                        | Fuente de evidencia o autoridad                                                                                                                                               |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Contrato vigente         | Las rutas y respuestas que los consumidores legacy esperan hoy, especialmente `POST /api/bitacora` y `GET /api/bitacora/{idBitacora}`.                                                                  | Java legacy, colección Bruno y evidencia de ejecución disponible.                                                                                                             |
| Contrato propuesto       | La superficie NestJS y sus reglas de registro interno, seguridad, idempotencia, validación y persistencia descritas como TO-BE, incluyendo la propuesta de coordinación reutilizable para consumidores. | Secciones TO-BE de este inventario, la especificación técnica funcional de SIEX, OpenSpec y pruebas del microservicio; requiere reconciliación antes de declararse normativa. |
| Compatibilidad histórica | Casing, envelope `Portal-Divisas-Configuraciones-Bitacora`, comportamiento de errores, identificadores y diferencias que deben preservarse o clasificarse durante coexistencia.                         | Java/Bruno, inventario AS-IS y gates operativos de migración.                                                                                                                 |
| Decisiones pendientes    | Campos requeridos, shape final de respuestas, prefijo final, políticas operativas, convivencia del endpoint simple con el protocolo de coordinación y cualquier diferencia no aprobada.                 | Tabla de pendientes y aprobaciones explícitas del owner y de las áreas responsables.                                                                                          |

### 0.3 Criterio de cierre del issue

Este issue queda cerrado para la fase de identificación de responsables y
fuentes: existe un owner técnico declarado, existe una fuente corporativa para
los representantes iniciales y se estableció OpenAPI v2.0 como fuente oficial
objetivo. El cierre no implica que el archivo OpenAPI ya exista ni autoriza
cutover, dual-write, backfill o la creación del skill del consumidor.

Antes de implementar el consumidor debe quedar aprobada la versión normativa
final de OpenAPI v2.0, con sus decisiones pendientes resueltas o clasificadas;
el YAML actual del proyecto es la base contractual existente, no sustituye esa
aprobación. Las aprobaciones corporativas que contengan nombres o datos de
contacto permanecen fuera del repositorio.

### 0.4 Nombres canónicos aprobados

El owner de Bitácora aprobó explícitamente por correo corporativo la siguiente
nomenclatura para el contrato nuevo:

| Concepto                   | Nombre canónico     | Compatibilidad histórica                                                                                   |
| -------------------------- | ------------------- | ---------------------------------------------------------------------------------------------------------- |
| Header del consumidor      | `x-id-consumidor`   | `consumerId` sólo como evidencia histórica; el runtime nuevo lo rechaza.                                   |
| Campo del consumidor       | `idConsumidor`      | `consumerId` en persistencia o índices históricos; no se agrega al payload cuando el header lo transporta. |
| Header de correlación      | `x-id-correlacion`  | `x-correlation-id` sólo como evidencia histórica; no es entrada válida.                                    |
| Campo de correlación       | `idCorrelacion`     | `correlationId` sólo como evidencia histórica; no se lee ni se escribe.                                    |
| Descripción                | `descripcionAccion` | `descripcion` en el request actual del endpoint simple.                                                    |
| Identificador de operación | `idOperacion`       | Nombre nuevo del protocolo de coordinación.                                                                |
| Clave de idempotencia      | `claveIdempotencia` | Nombre canónico desde el contrato de registro interno.                                                     |

La implementación canónica es breaking para consumidores legacy. La evidencia
histórica no autoriza leer, escribir, convertir o eliminar documentos legacy.
El despliegue debe ser observable y compatible con rollback de código e índices,
sin revertir documentos.

## 1. Inventario funcional y técnico

### 1.1 Componentes

| Componente          | Hecho                                                                                                                                                                                    | Evidencia                                                                                                                       | Interpretación                                                                                                                                                   | Hipótesis                                                                                                                                                             | Decisión pendiente                                                                                                                                | Impacto                                                                                    |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Controller          | Expone una consulta por rango/filtros y una consulta por identificador.                                                                                                                  | `BitacoraController.java:28-79`                                                                                                 | La superficie HTTP legacy central de Bitácora es de lectura.                                                                                                     | Las consultas se conservarán durante coexistencia y el registro nuevo vivirá bajo una ruta interna NestJS.                                                            | Confirmar prefijo final del gateway y política de autorización por operación.                                                                     | Alta: cualquier cambio de casing rompe consumidores legacy.                                |
| Application/service | Registra eventos y transforma consultas a `ResponseApi`.                                                                                                                                 | `BitacoraServiceImpl.java:34-239`                                                                                               | Registro y consulta están acoplados en un servicio síncrono.                                                                                                     | El futuro caso de uso separará registro, consultas y política de auditoría.                                                                                           | Aprobar si cada consumidor requiere auditoría obligatoria o degradable.                                                                           | Alta: una falla puede afectar la operación que la invoca.                                  |
| Persistence         | Inserta, consulta por filtros y obtiene por `_id`.                                                                                                                                       | `BitacoraDao.java:35-227`                                                                                                       | Se usa el driver nativo y POJO codec, no Spring Data.                                                                                                            | El baseline de documento puede mapearse sin cambiar la colección.                                                                                                     | Validar compatibilidad de consultas con DocumentDB en el entorno objetivo.                                                                        | Alta: el orden y los filtros son parte del contrato.                                       |
| Model               | El evento contiene identidad, módulo, acción, descripción y documentos opcionales anterior/actual.                                                                                       | `Bitacora.java:14-108`                                                                                                          | El modelo expone más datos en consulta individual que en lista.                                                                                                  | La respuesta futura debe mantener minimización explícita.                                                                                                             | Aprobar clasificación campo por campo y retención.                                                                                                | Alta: riesgo de PII en respuestas y registros.                                             |
| Actions             | Las acciones observadas son `CONSULTAR`, `REGISTRAR`, `EDITAR` y `ELIMINAR`.                                                                                                             | `AccionBitacora.java:8-10`                                                                                                      | Existe allowlist de acciones en código, pero no de módulos.                                                                                                      | La acción será un value object/enumeración de dominio.                                                                                                                | Definir catálogo de módulos válidos.                                                                                                              | Media: un módulo vacío evita persistencia y cambia la trazabilidad.                        |
| Tests               | Hay pruebas unitarias de controller, service y DAO con mocks.                                                                                                                            | `src/test/java/com/baz/divisas/api/bitacora/`                                                                                   | No prueban paridad endpoint a endpoint ni DocumentDB.                                                                                                            | Se requiere una suite nueva aislada y otra de contrato.                                                                                                               | Definir ambientes y datos sintéticos para paridad.                                                                                                | Alta: no hay evidencia suficiente para cutover.                                            |
| Operation           | La auditoría legacy es síncrona y no hay evidencia de outbox, cola durable ni reintento transaccional. La especificación funcional propone coordinación explícita para los consumidores. | Llamadas directas a `bitacora.registrar(...)`; `docs/siex-bitacora-audit-technical-functional-spec.md`, secciones 4, 8, 9 y 11. | La consistencia y la latencia dependen del proceso solicitante; la propuesta agrega estados `PENDIENTE`, `CONFIRMADA`, `CANCELADA`, `EXPIRADA` y reconciliación. | La política inicial propone conexión `500 ms`, llamada `2 s`, operación `5–8 s`, reserva `2 min`, máximo de dos reintentos adicionales con backoff y sin retry ciego. | Aprobar la política de la sección 11 y su representación en `x-timeout-retry-expiration-policy`; revisar p95/p99 antes de habilitación operativa. | Alta: evitar bypass, duplicidad, expiración indebida o pérdida silenciosa de trazabilidad. |

### 1.2 Consumidores de `BitacoraServiceImpl`

La búsqueda estática en el monolito Java legacy identificó **23 archivos
productivos que invocan `BitacoraServiceImpl`**, además del controller y del
propio servicio. La clasificación histórica por contexto es:

| Contexto                  | Consumidores observados                                                                    | Uso principal                                                |
| ------------------------- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------ |
| `Catalogos` (Java legacy) | `CatalogosServiceImpl`                                                                     | Alta de divisa y referencia `idBitacoraAlta`.                |
| `Core`                    | `ClientesDao`, `ConfiguracionesServiceImpl`, `PerfilDeClientesServiceImpl`                 | Agrupación/bloqueo de clientes y cambios de configuración.   |
| `Digital`                 | `ConfiguracionesDigitalServiceImpl`, `CotizacionesDao`                                     | Cambios de parametría y estatus de cotización.               |
| `SIEX`                    | `api/siex/configuraciones/services/ConfiguracionesServiceImpl`                             | Registro y eliminación de configuración.                     |
| `TEF`                     | Servicios de regiones, segmentos, sucursales, límites, spreads, spots y utilerías de carga | Altas, actualizaciones, estatus y referencias `idBitacora*`. |
| `Usuarios`                | `UsuariosServiceImpl`                                                                      | Actualización de usuarios.                                   |

Esta fila identifica llamadas internas del monolito Java; no representa un
módulo local ni una integración HTTP vigente con `microservice-dvs-logbook`.
Evidencia puntual de llamadas: `grep` sobre
`src/main/java/com/baz/divisas/api` del repositorio Java mostró invocaciones a `registrar` y
`registrarCambioEstatus` en esos consumidores. Las llamadas pueden incluir
documentos anterior/actual y el identificador devuelto se guarda en entidades
de otros contextos, especialmente en TEF.

**Interpretación:** Bitácora es una capacidad transversal, pero no es owner de
las colecciones de clientes, configuración, divisas, límites, regiones,
segmentos, spots, cotizaciones o usuarios.  
**Impacto:** no se debe cambiar el contrato de registro ni eliminar el
servicio legacy mientras existan estas referencias. La integración de SIEX es
el primer consumidor de referencia para el contrato reutilizable propuesto; no
limita el alcance a ese bounded context.

## 2. Contrato HTTP reconciliado

### 2.1 Consultas centrales

| Método | Ruta legacy exacta           | Operación             | Request                                                   | Respuesta                                                                                                   |
| ------ | ---------------------------- | --------------------- | --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `POST` | `/api/bitacora`              | `getBitacoraPorFecha` | JSON `BitacoraRequest`                                    | Envelope `ResponseApi` con lista de eventos sin documentos anterior/actual; `detalle=true` cuando existían. |
| `GET`  | `/api/bitacora/{idBitacora}` | `getBitacoraPorId`    | `idBitacora` string hexadecimal de 24 caracteres en TO-BE | Envelope `ResponseApi` con el evento completo cuando existe.                                                |

El casing observado es `/api/bitacora` en minúsculas y `idBitacora` con `B`
mayúscula. No se debe normalizar a otra variante.

En el microservicio NestJS, ambas consultas requieren `token`, `x-id-acceso` y
`x-id-consumidor`. `ProxyAuthGuard` autentica `token`; `UseEncryptionV2` ejecuta
`KeysGuard` y valida `x-id-acceso` mediante el servicio corporativo antes de
leer o autorizar `consumerId`. Una ausencia, rechazo, timeout o error de red
en cualquiera de los dos controles corporativos responde `401` sin bypass. El
valor de `x-id-consumidor` debe coincidir exactamente con un identificador configurado en
`LOGBOOK_ALLOWED_CONSUMERS`; ausencia o falta de pertenencia responde `403` sin
consultar Bitácora.

#### `BitacoraRequest` / `ConsultarBitacoraDTO`

```json
{
  "idModulo": "TEF/SUCURSALES/LIMITESSUCURSAL",
  "fechaInicio": "2024-01-01",
  "fechaFin": "2024-01-31",
  "idUsuario": "synthetic-user"
}
```

El contrato actual del proyecto (`docs/portal-divisas-configuraciones-v1_0.yaml`)
declara el body como requerido, exige `idModulo`, limita los campos no
conocidos (`additionalProperties: false`) y restringe `idModulo` e `idUsuario`
para impedir caracteres de control y operadores NoSQL. `fechaInicio` y
`fechaFin` son opcionales individualmente, pero el YAML exige que se envíen
juntos cuando se utilice el rango. Las fechas usan `YYYY-MM-DD`.

La evidencia legacy de Java y Bruno difiere: Bruno envía `{}` y el DAO invoca
`isEmpty()` sobre los cuatro valores. Por ello el comportamiento histórico y
el contrato actual del proyecto aún requieren reconciliación contra Java antes
de declarar estas validaciones como compatibilidad legacy definitiva.

#### Filtros y orden

- El contrato actual exige `idModulo` y siempre se agrega igualdad por ese campo.
- El rango se aplica sólo cuando ambas fechas están presentes; el YAML exige
  que se envíen juntas.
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

El contrato de Bitácora define un envelope `PortalDivisasResponse` con
`mensaje` y `folio`; las respuestas `2xx` incluyen `resultado` cuando
corresponde y omiten `codigo`. Los errores incluyen `codigo`, `mensaje`,
`folio`, `info` y `detalle` (arreglo singular), y usan el patrón
`{status}.Portal-Divisas-Configuraciones-Bitacora.{status}{status}`.
`httpStatus` es interno y no se serializa.

| Caso                                                     | Estado observado/documentado | Mensaje/código                                                                                    |
| -------------------------------------------------------- | ---------------------------: | ------------------------------------------------------------------------------------------------- |
| Consulta con información                                 |                        `200` | `OK`; `resultado` contiene lista o evento.                                                        |
| Consulta sin información                                 |                        `404` | `SIN_RESULTADOS`; detalle público equivalente a “No existe información.”                          |
| Petición inválida                                        |                        `400` | Declarado en OpenAPI; la validación efectiva del body requiere reconciliación.                    |
| `token` ausente o inválido                               |                        `401` | `ProxyAuthGuard` rechaza antes de leer `consumerId`; el envelope público no revela causa interna. |
| `x-id-acceso` ausente, inválido o servicio no disponible |                        `401` | `KeysGuard` rechaza sin bypass ni ejecución del caso de uso.                                      |
| `consumerId` ausente o no permitido                      |                        `403` | La allowlist local rechaza antes de ejecutar consultas o escrituras.                              |
| Falla no controlada                                      |                        `500` | Declarado en OpenAPI y sujeto al handler global.                                                  |

El catálogo operativo aprobado para errores y reintentos está en la sección
13.6 de `docs/siex-bitacora-audit-technical-functional-spec.md` y en
`x-error-catalog` del OpenAPI. Un timeout sin respuesta concluyente devuelve
`503` sin éxito, conserva la misma clave de idempotencia y lleva la operación a
`REQUIERE_RECONCILIACION`; una confirmación repetida y compatible devuelve
`200` con el estado existente sin una nueva escritura.

### 2.3 Bruno versus Java versus OpenAPI

| Fuente                                          | Hallazgo                                                                                                                                                                                                  | Diferencia/gap                                                                                                       |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Java mapping                                    | `GET /api/bitacora/{idBitacora}` y `POST /api/bitacora`.                                                                                                                                                  | No hay endpoint de registro HTTP.                                                                                    |
| OpenAPI legacy de referencia                    | Declara `200/400/401/403/404/500` para ambas consultas y seguridad `Bearer`.                                                                                                                              | No fija completamente campos requeridos ni el shape concreto de `resultado`.                                         |
| `docs/portal-divisas-configuraciones-v1_0.yaml` | Declara Swagger/OpenAPI 2.0, base path `/portal-divisas/configuraciones/bitacora/v1`, headers `token`, `x-id-acceso`, `x-id-consumidor` y `x-id-correlacion`; fija schemas y errores del contrato actual. | Su `info.version` es `1.0.0`; todavía debe reconciliarse contra Java/Bruno y aprobarse como versión normativa final. |
| Bruno                                           | `LEGACY/BITACORA/004-getBitacoraPorId.yml` y `005-getBitacoraPorFecha.yml`; usa `Authorization: Bearer {{jwt}}` como variable.                                                                            | La consulta por fecha envía `{}`, lo que contradice el uso de `isEmpty()` sin null-check en DAO.                     |
| Consumidores internos                           | Invocan métodos Java directamente.                                                                                                                                                                        | No existe contrato HTTP legacy para reemplazar esas llamadas.                                                        |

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

Este endpoint simple representa la propuesta TO-BE actualmente documentada para
registrar un evento final. La especificación técnica funcional de SIEX propone
conservarlo y agregar un protocolo reutilizable de coordinación; por lo tanto,
los endpoints de coordinación descritos a continuación no se consideran parte
del contrato vigente ni están habilitados por esta documentación.

Esta ruta es una capacidad nueva del microservicio y **no representa una ruta
existente de Java**:

| Método | Ruta                            | Propósito                                                      | Owner de escritura                                                                         |
| ------ | ------------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `POST` | `/interno/eventos-de-auditoria` | Registrar un evento enviado por otro microservicio autorizado. | Exclusivamente `microservice-dvs-logbook`; documentado en el contrato actual del proyecto. |

#### Request

```json
{
  "claveIdempotencia": "synthetic-operation-001",
  "idUsuario": "synthetic-user",
  "idModulo": "TEF/DIVISAS",
  "tipoAccion": "EDITAR",
  "descripcionAccion": "Cambio sintético de estado",
  "nombre": "Synthetic",
  "apellidoPaterno": "Tester",
  "datosAnteriores": { "active": false },
  "datosActuales": { "active": true }
}
```

Contrato de entrada:

- `claveIdempotencia`, `idUsuario`, `idModulo`, `tipoAccion` y
  `descripcionAccion`
  son obligatorios.
- `tipoAccion` se limita a `CONSULTAR`, `REGISTRAR`, `EDITAR` y `ELIMINAR`.
- `datosAnteriores` y `datosActuales` son documentos opcionales y no tienen un
  esquema de negocio global: pueden contener las propiedades que requiera cada
  módulo. Sólo se aplican las validaciones estructurales y de seguridad; no se
  acepta contenido interpretable como operador NoSQL.
- `nombre`, `apellidoPaterno` y `apellidoMaterno` son opcionales.
- `idCorrelacion` se obtiene automáticamente del contexto de la solicitud y
  enviarlo en el body responde `400`.
- La identidad funcional se toma de `idUsuario` y nombres validados. El
  `x-id-consumidor` autorizado se mapea a `idConsumidor` para autorización,
  persistencia e idempotencia; no se recibe `idConsumidor` en el body.
- `id` no se recibe: MongoDB/DocumentDB genera `_id` y el servicio devuelve su
  representación hexadecimal.
- Límites iniciales: textos hasta 4,000 caracteres, documentos hasta 65,536
  caracteres serializados, profundidad máxima 8 y hasta 1,000 campos/items.

#### Response y errores

| Caso                                             |  HTTP | Regla                                                                                                                                 |
| ------------------------------------------------ | ----: | ------------------------------------------------------------------------------------------------------------------------------------- |
| Evento persistido                                | `201` | Devuelve el envelope `PortalDivisasResponse` con `mensaje`, `folio` y `resultado.id`, sin `codigo`, y no expone documentos sensibles. |
| Payload inválido                                 | `400` | No persiste ni registra el body completo.                                                                                             |
| Credencial ausente o inválida                    | `401` | El guard corporativo rechaza antes de leer `x-id-consumidor` y antes del caso de uso.                                                 |
| `x-id-consumidor` ausente o no autorizado        | `403` | La allowlist local rechaza sin consultar ni modificar datos.                                                                          |
| `idConsumidor + claveIdempotencia` ya utilizados | `409` | No crea una segunda escritura; conserva trazabilidad del conflicto.                                                                   |
| Falla de persistencia                            | `500` | Error interno compatible sin detalles de infraestructura.                                                                             |
| Servicio no disponible/timeout                   | `503` | Respuesta operativa compatible; no habilita bypass del consumidor.                                                                    |

#### Idempotencia, PII y seguridad

El primer uso de `idConsumidor + claveIdempotencia` crea el evento. La misma
combinación no genera una segunda escritura y responde `409`; la misma clave
puede usarse por consumidores autorizados distintos.

Sólo microservicios registrados y autorizados por el mecanismo corporativo
pueden invocar la ruta. Las tres operaciones de Bitácora requieren `token`,
`x-id-acceso` y el header canónico `x-id-consumidor`; el contrato actual también
documenta el header opcional `x-id-correlacion`. Los dos primeros controles son
corporativos y el último es autorización local; su valor se compara exactamente contra
`LOGBOOK_ALLOWED_CONSUMERS`. La lista concreta de consumidores no se documenta
ni registra; no se inventan IdP, issuer, audience, JWKS, scopes o roles.

Tokens, credenciales, llaves, headers reales, cuerpos completos y PII no
necesaria están prohibidos en logs, métricas, fixtures y trazas. La frontera
`RedactingLogger` descarta mensajes sensibles emitidos por `@gs/crypto@0.1.1`;
si la redacción no puede verificarse después de una actualización, el flujo
queda bloqueado como gate de seguridad. Se conservan únicamente metadatos
correlacionables derivados de `idCorrelacion`, `x-id-solicitud` y `x-id-traza`;
el runtime no acepta los aliases históricos.

### 2.6 Protocolo de coordinación TO-BE para consumidores

La especificación técnica funcional de SIEX define el siguiente contrato
reutilizable para que cada consumidor aplique su cambio de negocio y Bitácora
confirme, cancele o reconcilie la auditoría sin acceso directo a MongoDB:

```text
POST /interno/eventos-de-auditoria/preparar
POST /interno/eventos-de-auditoria/confirmar
POST /interno/eventos-de-auditoria/cancelar
POST /interno/eventos-de-auditoria/reconciliacion
GET  /interno/eventos-de-auditoria/{claveIdempotencia}
```

El contrato define `idOperacion`, `claveIdempotencia` e `idCorrelacion` como
conceptos distintos; `idCorrelacion` no puede sustituir a la clave de
idempotencia. También define la unicidad de `idConsumidor +
claveIdempotencia`, estados de coordinación en español de México y la
colección central `MonitoreoClientes.operacionesAuditoria`, propiedad de
Bitácora, separada de la colección histórica
`MonitoreoClientes.bitacoraPortalDivisas`.

La configuración distingue ambas colecciones dentro de la base
`MonitoreoClientes`:

```dotenv
LOGBOOK_DB=MonitoreoClientes
LOGBOOK_COLLECTION=bitacoraPortalDivisas
LOGBOOK_COORDINATION_COLLECTION=operacionesAuditoria
```

`estadoAuditoria`, `estadoCambio` e `historialTransiciones` pertenecen a
`operacionesAuditoria`. No deben escribirse en `bitacoraPortalDivisas`, que
conserva únicamente el evento histórico final.

La matriz de reconciliación propuesta compara el estado central mediante API,
la persistencia de negocio del consumidor y, si existe, su journal local. La
combinación `No aplicado + PENDIENTE` cancela; `Aplicado + PENDIENTE`
confirma; `Aplicado + CONFIRMADA` cierra como confirmado; `No aplicado +
CONFIRMADA` marca `INCONSISTENTE` y abre un incidente crítico; cualquier
resultado desconocido mantiene `REQUIERE_RECONCILIACION`. El consumidor es
responsable de conocer el resultado de negocio y Bitácora conserva el estado
central y el historial de transiciones.

Este protocolo queda definido como contrato TO-BE candidato a la versión 1.0,
pero no está habilitado para tráfico productivo. Antes de su implementación o
consumo por SIEX deben cerrarse los siguientes gates:

- payloads, respuestas, códigos y errores de cada operación;
  - adopción de `x-id-consumidor` como header canónico y su mapeo con el proxy
    corporativo; `consumerId` queda sólo como evidencia histórica rechazada;
- estados persistentes, transiciones, expiración, reconciliación y política de
  idempotencia;
- matriz operativa de reconciliación, fuentes de evidencia, ownership y
  tratamiento de estados desconocidos;
- estrategia y matriz de pruebas CT-01 a CT-14, con datos sintéticos,
  comparación Java/Bruno y gates de redacción;
- ownership, índice único y retención de `operacionesAuditoria`;
- política por consumidor y caso de uso (`AUDITORIA_OBLIGATORIA`,
  `AUDITORIA_DEGRADABLE` o `SIN_AUDITORIA`);
- publicación y aprobación de estos elementos en OpenAPI v2.0.

## 3. Seguridad AS-IS y trazabilidad

| Tema                    | Hecho/evidencia                                                                                                        | Interpretación e impacto                                                                                   |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Protección de `/api/**` | `WebSecurityConfig.java:72-83` exige `ROLE_DIVISAS_PORTAL`; endpoints públicos no incluyen Bitácora.                   | Las dos consultas requieren autenticación y autorización global.                                           |
| JWT                     | `AuthTokenFilter.java:41-83` extrae JWT, valida firma/expiración y carga el principal; además compara IP y User-Agent. | No se debe inferir un IdP, issuer, audience, JWKS o scopes no demostrados.                                 |
| Contexto del evento     | El filtro toma `x-id-usuario` y `x-id-modulo` para el principal.                                                       | El módulo y usuario del evento dependen del contexto de sesión; se requiere contrato equivalente.          |
| 401                     | `AuthEntryPointJwt.java:23-46`.                                                                                        | Debe conservarse una respuesta pública compatible sin token ni causa sensible.                             |
| 403                     | `AuthAccessDeniedHandler` y regla de autorización global.                                                              | Debe probarse que no se consulta ni modifica información antes del rechazo.                                |
| CORS/CSRF/sesión        | CORS wildcard con credenciales, CSRF deshabilitado, sesión stateless.                                                  | Es evidencia AS-IS, no una decisión TO-BE. Cualquier endurecimiento requiere aprobación.                   |
| Headers/logs            | `LogApp` limpia caracteres de control, pero el flujo legacy debe revisarse para evitar cuerpos, PII o credenciales.    | No copiar logs reales; conservar sólo `x-id-traza`/`x-id-solicitud` e identificadores funcionales mínimos. |

El destino conserva los headers corporativos configurables `token` y
`x-id-acceso`, y agrega el contrato fijo de `x-id-consumidor`. Se acepta como premisa
aprobada que el proxy elimina cualquier valor entrante de ese header, autentica
al consumidor y lo reinserta posteriormente. El repositorio no configura ni
verifica esa conducta. `AuditConsumerGuard` autentica primero y sólo después
autoriza el valor contra la allowlist.

## 4. Ownership y límites de datos

### 4.1 Persistencia central

La configuración Java declara `MONITOREOCLIENTESBD` y `BITACORACOLECCION` con
valores legacy `MonitoreoClientes` y `bitacoraPortalDivisas`. MongoDB local
confirmó la existencia de esa colección. El owner técnico declarado para
Bitácora es Monitoreo de operaciones, Área del Corporativo; la especificación
funcional asigna a Bitácora el ownership de esta persistencia. La aprobación
formal de ownership de datos y retención debe quedar reflejada en OpenAPI v2.0
o en el artefacto corporativo que lo complemente.

| Colección/capacidad                                                                                    | Owner confirmado                                                                                                              | Consumidores/evidencia                                                     | ACL o bloqueo                                                      |
| ------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `MonitoreoClientes.bitacoraPortalDivisas`                                                              | Bitácora, bajo coordinación de Monitoreo de operaciones; pendiente de formalización documental de ownership de datos.         | `BitacoraDao`; consumidores internos vía `BitacoraServiceImpl`.            | `logbook` sólo debe acceder mediante su puerto; no dual-write.     |
| `MonitoreoClientes.operacionesAuditoria`                                                               | Bitácora, bajo coordinación de Monitoreo de operaciones; aprobación de datos, retención e índice requerida antes del cutover. | Consumidores internos únicamente mediante las cinco rutas de coordinación. | Acceso directo bloqueado; requiere índice único y ACL aprobados.   |
| Bitácoras de `Middleware` (notificaciones, caja, operación, enrolamiento, rechazos y otras observadas) | No confirmado por este assessment.                                                                                            | Propiedades Java y colecciones locales; no son `BitacoraDao`.              | Bloqueado el acceso directo desde `logbook`; requiere owner y ACL. |
| Bitácoras de clientes                                                                                  | Core/operación pendiente.                                                                                                     | `ClientesDao` y propiedades de Middleware.                                 | No compartir documento ni repositorio con Bitácora central.        |
| Bitácoras de cuestionarios                                                                             | Core/operación pendiente.                                                                                                     | `CertificacionDao` y propiedades/configuración de cuestionarios.           | Contrato/ACL explícito; no lectura directa desde `logbook`.        |
| Bitácoras de beneficios/cupones                                                                        | Core/beneficios pendiente.                                                                                                    | Propiedades de Middleware y servicios de beneficios.                       | Bloqueado hasta resolver owner y retención.                        |
| `Autenticacion`/bitácoras de llaves                                                                    | Seguridad/IAM pendiente.                                                                                                      | Configuración de seguridad y colecciones de llaves.                        | Fuera del bounded context; nunca copiar a eventos o fixtures.      |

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

| Clase                  | Regla de assessment                                                                                                                                                 |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Identidad mínima       | Usar identificador técnico mínimo; nombres y apellidos requieren justificación funcional.                                                                           |
| Descripción            | Allowlist y límite antes de persistir; nunca incluir tokens, credenciales, llaves o headers.                                                                        |
| Estado anterior/actual | BSON estructurado, minimizado por caso de uso y sin claves de operador; no incluir secretos ni PII innecesaria.                                                     |
| Respuestas             | La lista no expone documentos de detalle; el detalle individual requiere aprobación de exposición.                                                                  |
| Logs/métricas/trazas   | Sólo metadatos derivados de `x-id-traza`/`x-id-solicitud`, operación, estado y latencia; nunca cuerpos completos, tokens, credenciales, headers o PII no necesaria. |
| Fixtures               | Datos sintéticos y marcadores no reales; prohibidos secretos, headers reales y PII real.                                                                            |
| Retención              | No hay TTL ni política cuantitativa demostrada; mantener como gate de Datos/Auditoría antes de persistir nuevos flujos.                                             |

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

Esta evidencia corresponde a documentos históricos de la colección Legacy; no
existen documentos producidos por endpoints de registro Java porque el
monolito registraba mediante `BitacoraServiceImpl`, sin endpoint HTTP. Las
pruebas HTTP de NestJS usan persistencia en memoria o colecciones temporales
sintéticas y no deben interpretarse como datos Legacy.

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
- el índice único compuesto histórico `consumerId + claveIdempotencia` permitió la misma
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
2. Inventario operativo y transición coordinada de consumidores hacia el header
   canónico `x-id-consumidor`; `consumerId` no es aceptado por el runtime nuevo.
3. Requisitos efectivos de `BitacoraRequest` y divergencia del body `{}` de Bruno.
4. Clasificación de operaciones audit-required/no críticas y aprobación de la
   política de timeout, expiración, reconciliación y retry de la sección 11.
5. Política aprobada de PII, retención, detalle individual y purga.
6. Paridad Java/NestJS contra tráfico controlado; la compatibilidad DocumentDB
   se asume aprobada y cualquier contradicción abre un gate.
7. Criterios cuantitativos de latencia, error, duplicidad y disponibilidad.

### Gate de migración

No se autoriza dual-write, shadow con escrituras, cambio de owner ni cambio de
seguridad hasta cerrar los gaps anteriores y obtener aprobación funcional,
arquitectura, seguridad y datos.

### Rollback

El despliegue del contrato `x-id-consumidor` se realiza por versión y routing. Antes
de dirigir tráfico se inventariarán los consumidores y se cargarán únicamente
sus identificadores canónicos aprobados en `LOGBOOK_ALLOWED_CONSUMERS`. Durante
la transición se observan tasas de éxito, `401/403`, errores y latencia con
`x-id-traza`/`x-id-solicitud`, sin registrar identidades ni la allowlist.

El comportamiento confirmado del proxy —eliminar cualquier `x-id-consumidor`
entrante, autenticar y reinsertar el header confiable— es una premisa aprobada,
no un gate adicional ni una configuración gestionada por este repositorio.

Ante un aumento inesperado de `401/403`, errores, latencia o pérdida de paridad,
el rollback consiste en regresar el routing o la versión del servicio. La
versión anterior puede ignorar el header adicional. No se eliminan eventos, no
se ejecuta backfill y no se modifica
`MonitoreoClientes.bitacoraPortalDivisas`; se conservan correlación, evidencia
de fallas y ownership original. Este procedimiento no autoriza por sí mismo el
cutover ni el retiro de consumidores.
