# Bitácora: inventario AS-IS y contrato aprobado

**Estado:** inventario AS-IS y contrato 1.1.0 **APROBADO** por cambio breaking.
La línea base 1.0.0 queda como evidencia histórica; la aprobación estratégica no
habilita por sí sola tráfico productivo, cutover, dual-write ni escrituras de
migración.

**Contrato aprobado:** `Portal-Divisas-Configuraciones-Bitacora` v1.1.0.

**Fecha de evidencia y aprobación estratégica:** 2026-12-10.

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
- `docs/portal-divisas-configuraciones-bitacora-v1_0.yaml` (contrato del proyecto,
  Swagger/OpenAPI 2.0, `info.version: 1.1.0`)
- `docs/bitacora-audit-technical-functional-spec.md` (especificación funcional
  y técnica para la integración reutilizable)
- Runtime de `src/modules/logbook/`, `src/config/config.ts`, `src/main.ts` y
  pruebas HTTP/configuración bajo `tests/`.
- MongoDB local, sólo lectura, base `MonitoreoClientes`.

> Este documento no contiene tokens, credenciales, llaves, headers reales ni
> valores de identidad obtenidos de datos. Los ejemplos de payload deben ser
> sintéticos.

## Estado canónico de la migración de identificadores

El contrato ejecutable nuevo acepta únicamente `x-id-consumidor` y
`x-id-correlacion` como identidad y correlación. Los headers de diagnóstico
retirados están fuera del contrato activo. Sus campos técnicos de
persistencia son `idConsumidor` e `idCorrelacion`. Los nombres `consumerId`,
`x-correlation-id`, `x-request-id`, `x-trace-id` y `correlationId` se conservan
únicamente en las secciones que citan evidencia histórica. No existe gateway
local, fallback,
alias de transporte, dual-write ni backfill.
Los documentos históricos sin campos canónicos quedan fuera de las consultas
nuevas y no se transforman.

## 0. Gobernanza y fuentes de autoridad

### 0.0 Registro de aprobación y control de cambios

Este inventario es el punto de aprobación del contrato versionado. La versión
normativa aprobada es:

| Campo                            | Valor                                                                 |
| -------------------------------- | --------------------------------------------------------------------- |
| Identificador                    | `Portal-Divisas-Configuraciones-Bitacora`                             |
| Versión                          | `1.1.0`                                                               |
| Documento normativo              | `docs/contract/logbook-inventory.md`                                  |
| Especificación de máquina        | `docs/portal-divisas-configuraciones-bitacora-v1_0.yaml` (Swagger/OpenAPI 2.0) |
| Especificación técnica funcional | `docs/bitacora-audit-technical-functional-spec.md`                    |
| Estado                           | `APROBADA`                                                            |
| Aprobador funcional/técnico      | Aprobación explícita del solicitante; identidad omitida por privacidad |
| Fecha de aprobación              | 10/12/2026                                                            |

La aprobación se registra mediante una entrada explícita en la tabla siguiente.
No se deben registrar nombres personales, correos,
tokens, headers reales ni otra PII.

| Versión | Decisión | Fecha      | Referencia de decisión                                 | Alcance                                                                                                                       |
| ------- | -------- | ---------- | ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| `1.0.0` | Aprobado para implementación de consumidores | 09/12/2026 | Aprobación explícita del solicitante después de revisar el inventario y el runtime | Línea base histórica; no autoriza habilitación productiva ni cutover |
| `1.1.0` | Aprobado por eliminación de headers de diagnóstico y observabilidad local | 10/12/2026 | Aprobación explícita del solicitante y OpenSpec `align-corporate-logger-correlation-headers` | Cuatro headers vigentes, correlación única, redacción allowlist y monitoreo corporativo; la habilitación operativa conserva sus gates y rollback por routing |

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
| Endpoints           | Secciones 2.1, 2.5 y 2.6                                    | Métodos, rutas, casing, owner y estado vigente/aprobado están clasificados                                                                     |
| Modelos             | Secciones 2.1, 2.5 y YAML `definitions`                     | Requests, eventos, respuestas y envelope tienen nombres y ejemplos sintéticos                                                                   |
| Headers             | Secciones 2.1, 2.5, 3 y YAML `x-security`                   | `token`, `x-id-acceso`, `x-id-consumidor` y `x-id-correlacion`; los headers de diagnóstico retirados sólo son evidencia histórica |
| Estados             | Sección 2.2 y especificación técnica funcional, sección 5    | HTTP, estados de coordinación y transición terminal están descritos                                                                             |
| Errores             | Sección 2.2 y especificación técnica funcional, sección 13.6 | Envelope, catálogo público, retry y reconciliación están definidos                                                                              |
| Idempotencia        | Sección 2.5 y especificación técnica funcional, secciones 3 y 8 | Clave compuesta, huella, repetición compatible y conflicto están definidos                                                                   |
| Seguridad           | Sección 3 y `docs/security/logbook-security-matrix.md`      | Autenticación, allowlist, orden de guards, redacción y prohibición de bypass                                                                    |
| Compatibilidad      | Secciones 2.3, 4, 6 y 7                                     | Java/Bruno, casing, envelope, identificadores, gaps y rollback están clasificados                                                               |
| Ejemplos sintéticos | Secciones 2.1 y 2.5, especificación técnica funcional sección 1.1 y YAML | No contienen tokens, headers reales, PII ni documentos de producción                                                                  |

### 0.1 Responsables

En la especificación OpenAPI, `token`, `x-id-acceso` y `x-id-consumidor` son
headers requeridos en las seis operaciones bajo
`/interno/eventos-de-auditoria`. `x-id-correlacion` se muestra como header
opcional únicamente en esas seis operaciones; las rutas legacy
`/api/bitacora` conservan su superficie OpenAPI sin ese parámetro accidental.
Cuando falta el header en runtime, la correlación canónica se genera y se
propaga sin modificar esta visibilidad contractual.

| Responsabilidad                          | Responsable o fuente                                                       | Estado                                                                                                                                                                                                         | Regla de evidencia                                                                                                                              |
| ---------------------------------------- | -------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Owner técnico de Bitácora                | Monitoreo de operaciones, Área del Corporativo                             | Declarado por el solicitante                                                                                                                                                                                   | La responsabilidad técnica y las decisiones de ownership deben coordinarse con esta área.                                                       |
| Representantes de consumidores iniciales | Correo corporativo oficial con la designación de cada área o funcionalidad | Fuente declarada; nombres no replicados en el repositorio                                                                                                                                                      | El correo corporativo es la fuente de los representantes. Este repositorio no copia nombres, direcciones ni otra PII.                           |
| Fuente oficial normativa del contrato    | Este inventario y OpenAPI v2.0 de Bitácora                       | La versión `1.1.0` está aprobada para consumidores. El YAML `docs/portal-divisas-configuraciones-bitacora-v1_0.yaml` es la especificación de máquina y debe mantenerse alineada con este inventario y el runtime. | Este inventario registra la aprobación estratégica y clasifica las diferencias observadas; el YAML no sustituye los gates de habilitación productiva. |

El owner técnico es responsable de coordinar la reconciliación del contrato y
de aprobar, junto con las áreas correspondientes, los cambios que afecten a
consumidores. La designación de representantes se conserva en el canal
corporativo indicado; no se inventan ni se duplican identidades en el código,
la documentación pública, fixtures o logs.

El archivo `docs/portal-divisas-configuraciones-bitacora-v1_0.yaml` es la especificación
de máquina del contrato aprobado. La aprobación permite implementar
consumidores de la API nueva de coordinación; no declara que esas rutas estén
habilitadas en producción ni autoriza cutover. Las diferencias puntuales entre
el YAML, Java/Bruno y el runtime se clasifican en este inventario y no deben
resolverse mediante cambios silenciosos.

La especificación técnica funcional es una fuente de diseño del contrato
reutilizable aprobado. No sustituye a Java/Bruno para las operaciones legacy ni
a la especificación de máquina para los esquemas de la API nueva.

### 0.2 Separación de estados contractuales

La documentación distingue las operaciones legacy de la API nueva. La paridad
Java/Bruno aplica a las operaciones legacy; las rutas nuevas se rigen por el
contrato aprobado, OpenSpec, OpenAPI, el runtime NestJS y sus pruebas.

| Estado                   | Qué representa en este documento                                                                                                                                                                        | Fuente de evidencia o autoridad                                                                                                                                               |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Contrato vigente         | Las rutas y respuestas que los consumidores legacy esperan hoy, especialmente `POST /api/bitacora` y `GET /api/bitacora/{idBitacora}`.                                                                  | Java legacy, colección Bruno y evidencia de ejecución disponible.                                                                                                             |
| Contrato nuevo aprobado  | La superficie NestJS y sus reglas de registro interno y coordinación reutilizable para consumidores. La aprobación permite desarrollar consumidores; la habilitación operativa continúa sujeta a configuración y gates. | Este inventario, la especificación técnica funcional, OpenSpec y pruebas del microservicio. |
| Compatibilidad histórica | Casing, envelope `Portal-Divisas-Configuraciones-Bitacora`, comportamiento de errores, identificadores y diferencias que deben preservarse o clasificarse durante coexistencia.                         | Java/Bruno, inventario AS-IS y gates operativos de migración.                                                                                                                 |
| Decisiones operativas    | Configuración por ambiente, allowlist, creación/provisión de índices, pruebas de integración, observabilidad y aprobación de habilitación/cutover.                                                   | Gates operativos y de migración; no invalidan la aprobación para implementar consumidores.                                                                                     |

### 0.3 Criterio de cierre del issue

El contrato 1.0.0 queda como línea base histórica. El contrato 1.1.0 está
aprobado para iniciar la implementación de consumidores.
Antes de dirigir tráfico al runtime deben completarse los controles operativos
aplicables, incluyendo configuración de allowlist, seguridad, persistencia,
idempotencia, rollback y cutover. La aprobación no autoriza dual-write,
backfill, cambio de ownership ni exposición productiva de rutas coordinadas.
Las aprobaciones corporativas que contengan nombres o datos de contacto
permanecen fuera del repositorio.

### 0.4 Nombres canónicos aprobados

El owner de Bitácora aprobó explícitamente por correo corporativo la siguiente
nomenclatura para el contrato nuevo:

| Concepto                   | Nombre canónico     | Compatibilidad histórica                                                                                   |
| -------------------------- | ------------------- | ---------------------------------------------------------------------------------------------------------- |
| Header del consumidor      | `x-id-consumidor`   | `consumerId` sólo como evidencia histórica; el runtime nuevo lo rechaza.                                   |
| Campo del consumidor       | `idConsumidor`      | `consumerId` en persistencia o índices históricos; no se agrega al payload cuando el header lo transporta. |
| Header de correlación      | `x-id-correlacion`  | `x-correlation-id` sólo como evidencia histórica; no es entrada válida.                                    |
| Campo de correlación       | `idCorrelacion`     | `correlationId` sólo como evidencia histórica; no se lee ni se escribe.                                    |
| Descripción                | `descripcionAccion` | Campo de coordinación/persistencia; `descripcion` es el nombre de transporte del endpoint simple.          |
| Identificador de operación | `idOperacion`       | Nombre nuevo del protocolo de coordinación.                                                                |
| Clave de idempotencia      | `claveIdempotencia` | Nombre canónico desde el contrato de registro interno.                                                     |

La implementación canónica es breaking para consumidores legacy. La evidencia
histórica no autoriza leer, escribir, convertir o eliminar documentos legacy.
El despliegue debe ser observable y compatible con rollback de código e índices,
sin revertir documentos.

### 0.5 Snapshot del runtime NestJS

La siguiente descripción refleja el código y las pruebas del microservicio al
09/12/2026; complementa el contrato legacy y no convierte las rutas nuevas en
rutas Java:

| Tema | Comportamiento implementado |
| --- | --- |
| Rutas efectivas | `src/main.ts` aplica `MICROSERVICE_PREFIX` y versionado URI `v{MICROSERVICE_VERSION}` antes de las rutas de este inventario. El `.env.example` produce `/v1` por defecto; el `basePath` publicado requiere configurar el prefijo `/portal-divisas/configuraciones/bitacora` y versión `1`. Las rutas de las secciones siguientes son sufijos lógicos, salvo cuando se identifican explícitamente como rutas Java legacy. |
| Guardas y headers | `ProxyAuthGuard` protege el controller. Cada operación usa `AuditConsumerGuard` y `UseEncryptionV2`; los headers corporativos predeterminados son `token` y `x-id-acceso`, ambos configurables. El header fijo `x-id-consumidor` se compara exactamente contra `LOGBOOK_ALLOWED_CONSUMERS`. |
| Validación HTTP | `ValidationPipe` transforma DTOs, elimina propiedades no declaradas y rechaza propiedades desconocidas, valores desconocidos y errores antes del caso de uso. Las validaciones de dominio también aplican longitudes, formato, seguridad de documentos y límites de tamaño/profundidad. |
| Correlación | Se acepta `x-id-correlacion`; si falta, se genera un UUID y sólo se propaga ese header. Los aliases históricos no son fallback. |
| Respuestas | Las respuestas exitosas se envuelven como `mensaje`, `folio` y `resultado`, sin `codigo`; los errores usan `codigo`, `mensaje`, `folio`, `info` y `detalle`, además de headers públicos correspondientes. El status HTTP se conserva (por ejemplo, `201`, `409`, `410` y `503`). |
| Persistencia | `NODE_ENV=test` o `USE_IN_MEMORY=true` usa memoria. En los demás casos se selecciona MongoDB o DocumentDB por `DATABASE_ENGINE`. El evento histórico se guarda en `LOGBOOK_DB.LOGBOOK_COLLECTION`; la coordinación usa `LOGBOOK_COORDINATION_COLLECTION`. |
| Índices | El adaptador de eventos asegura al iniciar un índice único parcial `{ idConsumidor: 1, claveIdempotencia: 1 }`. El índice único de coordinación sólo se crea al iniciar cuando `LOGBOOK_COORDINATION_INDEX_MANAGEMENT=true`; de lo contrario debe estar provisionado antes de habilitar coordinación persistente. |
| Coordinación | Las cinco rutas están implementadas, pero `LOGBOOK_COORDINATION_ENABLED` debe ser `true`. Fuera de `test`, también se requieren los seis gates `security,data,persistence,idempotency,rollback,cutover`. El valor predeterminado es `false`; la reserva predeterminada es 120,000 ms. |
| Límites de lectura | La consulta filtrada y la consulta por ID requieren consumidor autorizado, pero el repositorio no agrega `idConsumidor` al filtro histórico; la consulta por lista filtra por módulo/usuario/rango y por existencia de `idConsumidor`/`idCorrelacion`, y el lookup individual busca por ObjectId y existencia de esos campos. No hay aislamiento de lectura por consumidor en estas dos operaciones; la coordinación sí limita la clave a `idConsumidor`. |
| Confirmación coordinada | La confirmación crea el evento histórico y actualiza la operación de coordinación en llamadas de persistencia separadas; no usa una transacción distribuida. La combinación consumidor/clave y la recuperación de duplicados protegen las repeticiones, pero no equivalen a atomicidad entre colecciones. |

La aprobación histórica de este inventario permitió implementar contra el
contrato 1.0.0. La versión 1.1.0 está aprobada; las rutas de coordinación permanecen cerradas por defecto en
el runtime y su habilitación requiere que se satisfagan las condiciones de
configuración y despliegue anteriores.

## 1. Inventario funcional y técnico

### 1.1 Componentes

| Componente          | Hecho                                                                                                                                                                                    | Evidencia                                                                                                                       | Interpretación                                                                                                                                                   | Hipótesis                                                                                                                                                             | Decisión pendiente                                                                                                                                | Impacto                                                                                    |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Controller          | Java legacy expone consulta por rango/filtros y por identificador; NestJS implementa esas consultas, registro servicio-a-servicio y cinco operaciones de coordinación.                    | Java `BitacoraController.java:28-79`; Nest `src/modules/logbook/presentation/logbook.controller.ts` | La superficie HTTP legacy central es de lectura; el registro y la coordinación son capacidades nuevas de NestJS.                                                   | Las consultas se conservan durante coexistencia; el contrato 1.1.0 está aprobado para consumidores.                                     | Completar gates operativos antes de habilitar tráfico directo; no existe gateway local.                                               | Alta: cualquier cambio de casing legacy rompe consumidores.                                |
| Application/service | Java registra eventos y transforma consultas a `ResponseApi`; NestJS separa casos de uso para registro, consulta, lookup y coordinación. | Java `BitacoraServiceImpl.java:34-239`; Nest `src/modules/logbook/application/use-cases/` | NestJS coordina puertos y mantiene las reglas fuera del controller. | Los consumidores deben tratar la auditoría coordinada como parte de su operación de negocio, no como acceso directo a persistencia. | Definir para cada consumidor si la auditoría es obligatoria o degradable antes de habilitación. | Alta: una falla puede afectar la operación que la invoca. |
| Persistence         | NestJS selecciona memoria, MongoDB o DocumentDB; inserta, consulta por filtros, obtiene por ObjectId y persiste coordinación separada. | `src/modules/logbook/infrastructure/*repository.ts`, `audit.persistence.ts` | Los mappers separan documentos de persistencia de modelos de dominio; la confirmación no es transaccional entre colecciones. | El baseline de documento canónico usa `_id` BSON `ObjectId`; los documentos legacy con `_id` string quedan fuera de consultas nuevas. | Validar compatibilidad de consultas, índices y errores con DocumentDB en el entorno objetivo. | Alta: el orden, filtros e idempotencia son parte del contrato. |
| Model               | El evento contiene identidad, módulo, acción, descripción y documentos opcionales anterior/actual; la coordinación agrega estados, fingerprint y transiciones. | `src/modules/logbook/domain/audit-event.ts`, `audit-coordination.ts` | La lista minimiza documentos y el lookup individual los devuelve; coordinación conserva historial de transiciones. | Los consumidores deben minimizar PII antes de enviar documentos de negocio. | Aprobar clasificación campo por campo, retención y exposición de detalle individual. | Alta: riesgo de PII en respuestas y registros. |
| Actions             | Las acciones permitidas son `CONSULTAR`, `REGISTRAR`, `EDITAR` y `ELIMINAR`.                                                                                                             | Java `AccionBitacora.java:8-10`; Nest `src/modules/logbook/domain/audit-event.ts`                                              | Nest valida la acción y el formato de módulo; no existe catálogo global de módulos.                                                                             | Cada consumidor conserva el significado funcional de su módulo.                                                                                                       | Definir catálogo de módulos válidos si se requiere interoperabilidad adicional.                                                                    | Media: un módulo inválido evita persistencia y cambia la trazabilidad.                     |
| Tests               | Java tiene pruebas unitarias con mocks; NestJS tiene pruebas de dominio, casos de uso, persistencia, seguridad y HTTP para Logbook y coordinación. | Java `src/test/java/com/baz/divisas/api/bitacora/`; Nest `tests/logbook-*.test.ts`, `tests/audit-coordination*.test.ts`, `tests/http.test.ts` | Las pruebas Nest son evidencia del runtime; no prueban paridad end-to-end con Java ni certifican el ambiente DocumentDB. | Mantener pruebas sintéticas y agregar integración controlada por ambiente antes de cutover.                                                                 | Ejecutar pruebas de contrato/paridad y validación DocumentDB en el ambiente objetivo antes de dirigir tráfico.                                    | Alta: las pruebas del repositorio no bastan por sí solas para cutover.                      |
| Operation           | La auditoría legacy es síncrona, sin evidencia de outbox o cola durable. NestJS implementa registro simple y coordinación; el adaptador del registro simple usa `audit-required`, `block`, timeout `1,000 ms` y un intento. | Llamadas Java a `bitacora.registrar(...)`; `src/modules/logbook/infrastructure/audit-policy.adapter.ts`; especificación funcional, secciones 4, 8, 9 y 11. | La coordinación maneja estados `PENDIENTE`, `CONFIRMADA`, `CANCELADA`, `EXPIRADA`, `REQUIERE_RECONCILIACION` e `INCONSISTENTE`; no hay atomicidad distribuida entre colecciones. | Los timeouts y reintentos del consumidor deben considerar el timeout real y reutilizar la clave para reintentos seguros.                                                 | Medir p95/p99 y acordar timeouts del cliente antes de habilitación; no asumir que valores propuestos son configuración runtime.                    | Alta: evitar bypass, duplicidad, expiración indebida o pérdida silenciosa de trazabilidad. |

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
el primer consumidor de referencia para el contrato reutilizable aprobado; no
limita el alcance a ese bounded context.

## 2. Contrato HTTP reconciliado

### 2.1 Frontera de cifrado funcional

Las ocho operaciones HTTP de Logbook usan `UseLogbookEncryption`. El decorador
conserva `KeysGuard` y la autorización de consumidor existentes, y adapta
`EncryptionInterceptorV2` con metadata específica del bounded context.

La metadata efectiva se conserva en el handler original; el adaptador no crea un
handler sustituto ni una política global de campos. La matriz vigente es:

| Handler/operación | Request protegido (`AES_GCM`) | Response protegido (`RSA_OAEP`) | Envelope excluido |
| --- | --- | --- | --- |
| `POST /api/bitacora` | `idModulo`, `fechaInicio`, `fechaFin`, `idUsuario` | `resultado` y documentos funcionales anidados que devuelva la operación | `codigo`, `mensaje`, `folio`, `info`, `detalle`, status y correlación |
| `GET /api/bitacora/:idBitacora` | campos declarados por `QueryAuditRequestEncryption` cuando existan en el payload | `resultado` y documentos funcionales anidados | mismos campos públicos |
| Registro interno | `datosAnteriores`, `datosActuales` | `resultado` y datos funcionales anidados | mismos campos públicos |
| Coordinación (preparar, confirmar, cancelar, consultar, reconciliar) | `datosAnteriores`, `datosActuales`, `datosVerificados` | `resultado` y datos funcionales anidados | mismos campos públicos |

Las clases `RegisterAuditRequestEncryption`, `QueryAuditRequestEncryption`,
`CoordinationRequestEncryption` y `LogbookResponseEncryption` son la fuente
declarativa. El recorrido de documentos anidados sólo amplía temporalmente esa
metadata durante la transformación corporativa; no agrega campos del envelope
ni persiste metadata. Los valores opcionales permitidos en claro se restauran
antes de la validación. Una falla de transformación aborta antes del handler.

- El material funcional de `datosAnteriores`, `datosActuales` y
  `datosVerificados` usa `AES_GCM` en requests. El `resultado` y sus hojas
  funcionales anidadas usan `RSA_OAEP` en responses.
- La política recorre objetos y arreglos anidados sin cambiar su forma. Los
  valores desencriptados se normalizan sólo para booleanos, números, arreglos y
  objetos JSON; no se convierten headers ni metadata a texto cifrado.
- `mensaje`, `folio`, `codigo`, `info`, `detalle`, el status HTTP y
  `x-id-correlacion` permanecen legibles. Las excepciones de transformación
  abortan antes del caso de uso o antes de publicar el resultado funcional.
- El interceptor no cifra headers, parámetros corporativos, llaves, tokens ni
  documentos persistidos. Los límites de tamaño y profundidad siguen siendo los
  límites DTO/dominio vigentes; no se acepta un ciclo ni un valor no JSON.

Los fixtures sintéticos de esta frontera están en
`tests/fixtures/logbook-encryption.json`. No contienen llaves, credenciales,
tokens ni PII. La paridad Java/Bruno se conserva para rutas, métodos, status y
envelope; el cifrado funcional es una política aprobada del runtime NestJS y no
se atribuye a un contrato legacy inexistente.

### 2.2 Consultas centrales

| Método | Ruta legacy exacta           | Operación             | Request                                                   | Respuesta                                                                                                   |
| ------ | ---------------------------- | --------------------- | --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `POST` | `/api/bitacora`              | `getBitacoraPorFecha` | JSON `BitacoraRequest`                                    | Envelope `ResponseApi` con lista de eventos sin documentos anterior/actual; `detalle=true` cuando existían. |
| `GET`  | `/api/bitacora/{idBitacora}` | `getBitacoraPorId`    | `idBitacora` string hexadecimal de 24 caracteres en NestJS | Envelope `ResponseApi` con el evento completo cuando existe.                                                |

El casing observado es `/api/bitacora` en minúsculas y `idBitacora` con `B`
mayúscula. No se debe normalizar a otra variante.

En el microservicio NestJS, ambas consultas requieren `token`, `x-id-acceso` y
`x-id-consumidor`. `ProxyAuthGuard` autentica `token`; `UseEncryptionV2` ejecuta
`KeysGuard` y valida `x-id-acceso` mediante el servicio corporativo antes de
autorizar `x-id-consumidor`. Una ausencia, rechazo, timeout o error de red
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

El runtime declara el body requerido, limita propiedades desconocidas
(`whitelist: true`, `forbidNonWhitelisted: true`) y valida `idModulo`,
`idUsuario` y fechas. `idModulo` es obligatorio semánticamente; `fechaInicio` y
`fechaFin` son opcionales individualmente, pero el caso de uso rechaza que sólo
se envíe una. Las fechas deben tener forma `YYYY-MM-DD`; no se valida aquí que
sean una fecha calendario existente.

La evidencia legacy de Java y Bruno difiere: Bruno envía `{}` y el DAO invoca
`isEmpty()` sobre los cuatro valores. NestJS requiere `idModulo` y responde
`400` si falta. Esta diferencia queda clasificada como incompatibilidad legacy;
no se cambia el requisito aprobado del runtime ni se atribuye paridad inexistente.

#### Filtros y orden

- El contrato actual exige `idModulo` y siempre se agrega igualdad por ese campo.
- El rango se aplica sólo cuando ambas fechas están presentes; el YAML exige
  que se envíen juntas.
- En NestJS, el rango se convierte a límites `ObjectId` con inicio inclusivo
  (`$gte`, medianoche UTC) y día siguiente exclusivo (`$lt`).
- Las consultas agregan una condición BSON `_id` de tipo `objectId`; documentos
  legacy cuyo `_id` es string quedan excluidos.
- `idUsuario` se agrega sólo cuando no está vacío.
- La consulta conserva el orden descendente por `_id`.
- No hay paginación, límite explícito ni cursor documentado.

#### Representación de identificadores AS-IS y NestJS

La evidencia AS-IS de Java y de la colección histórica describe
`idBitacora`/`_id` como string; algunos documentos legacy pueden contener
timestamps serializados. Esa representación se conserva sin modificar, pero no
es compatible con la lectura del contrato NestJS. Por ello no existe un registro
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
| Petición inválida                                        |                        `400` | Runtime validado con `ValidationPipe`, DTOs y reglas de dominio; propiedades desconocidas se rechazan. |
| `token` ausente o inválido                               |                        `401` | `ProxyAuthGuard` rechaza antes de leer `x-id-consumidor`; el envelope público no revela causa interna. |
| `x-id-acceso` ausente, inválido o servicio no disponible |                        `401` | `KeysGuard` rechaza sin bypass ni ejecución del caso de uso.                                      |
| `x-id-consumidor` ausente o no permitido                 |                        `403` | La allowlist local rechaza antes de ejecutar consultas o escrituras.                              |
| Falla no controlada                                      |                        `500` | Declarado en OpenAPI y sujeto al handler global.                                                  |
| Coordinación deshabilitada o persistencia no disponible  |                        `503` | Las operaciones coordinadas fallan cerradas; no hay bypass hacia registro simple.                 |

El catálogo operativo aprobado para errores y reintentos está en la sección
13.6 de `docs/bitacora-audit-technical-functional-spec.md` y en
`x-error-catalog` del OpenAPI. Un timeout sin respuesta concluyente devuelve
`503` sin éxito, conserva la misma clave de idempotencia y lleva la operación a
`REQUIERE_RECONCILIACION`; una confirmación repetida y compatible devuelve
`200` con el estado existente sin una nueva escritura.

### 2.3 Bruno versus Java versus OpenAPI

| Fuente                                          | Hallazgo                                                                                                                                                                                                  | Diferencia/gap                                                                                                       |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Java mapping                                    | `GET /api/bitacora/{idBitacora}` y `POST /api/bitacora`.                                                                                                                                                  | No hay endpoint de registro HTTP.                                                                                    |
| OpenAPI legacy de referencia                    | Declara `200/400/401/403/404/500` para ambas consultas y seguridad `Bearer`.                                                                                                                              | No fija completamente campos requeridos ni el shape concreto de `resultado`.                                         |
| `docs/portal-divisas-configuraciones-bitacora-v1_0.yaml` | Declara Swagger/OpenAPI 2.0, base path `/portal-divisas/configuraciones/bitacora/v1`, headers `token`, `x-id-acceso`, `x-id-consumidor` y `x-id-correlacion`; contiene schemas para las rutas legacy y nuevas. | `info.version` es `1.1.0`. El YAML declara el contrato breaking aprobado y mantiene `descripcionAccion` en el DTO simple, mientras el runtime exige `descripcion`; esta divergencia debe resolverse antes de generación automática de clientes. La habilitación operativa continúa sujeta a los gates documentados. |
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

### 2.5 Registro nuevo del microservicio NestJS

Este endpoint está implementado en NestJS y forma parte del contrato nuevo
aprobado para consumidores. Java legacy no tiene una ruta HTTP de registro.
Conserva semántica de registro final, independiente del protocolo de coordinación.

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
- `idCorrelacion` se obtiene automáticamente del contexto de la solicitud y
  enviarlo en el body responde `400`.
- La identidad funcional se toma de `idUsuario` y nombres validados. El
  `x-id-consumidor` autorizado se mapea a `idConsumidor` para autorización,
  persistencia e idempotencia; no se recibe `idConsumidor` en el body.
- `id` no se recibe: MongoDB/DocumentDB genera `_id` y el servicio devuelve su
  representación hexadecimal.
- Límites runtime: identificadores, módulos, usuario y nombres hasta 255
  caracteres; `descripcion` hasta 4,000; documentos hasta 65,536 caracteres
  serializados, profundidad máxima 8, y hasta 1,000 campos/items. Se rechazan
  claves peligrosas/de PII, operadores NoSQL, ciclos y valores no JSON.

#### Response y errores

| Caso                                             |  HTTP | Regla                                                                                                                                 |
| ------------------------------------------------ | ----: | ------------------------------------------------------------------------------------------------------------------------------------- |
| Evento persistido                                | `201` | Devuelve el envelope `PortalDivisasResponse` con `mensaje`, `folio` y `resultado.id`, sin `codigo`, y no expone documentos sensibles. |
| Payload inválido                                 | `400` | No persiste ni registra el body completo.                                                                                             |
| Credencial ausente o inválida                    | `401` | El guard corporativo rechaza antes de leer `x-id-consumidor` y antes del caso de uso.                                                 |
| `x-id-consumidor` ausente o no autorizado        | `403` | La allowlist local rechaza sin consultar ni modificar datos.                                                                          |
| `idConsumidor + claveIdempotencia` ya utilizados | `409` | No crea una segunda escritura; conserva trazabilidad del conflicto.                                                                   |
| Falla de persistencia                            | `500` | Error interno compatible sin detalles de infraestructura; fallo de auditoría requerida se devuelve `503`.                             |
| Servicio no disponible/timeout                   | `503` | Respuesta operativa compatible; no habilita bypass del consumidor.                                                                    |

#### Idempotencia, PII y seguridad

El primer uso de `idConsumidor + claveIdempotencia` crea el evento. La misma
combinación no genera una segunda escritura y responde `409`; la misma clave
puede usarse por consumidores autorizados distintos.

Sólo microservicios registrados y autorizados por el mecanismo corporativo
pueden invocar las rutas. Todas las operaciones de Bitácora requieren `token`,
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
correlacionables derivados de `idCorrelacion`;
el runtime no acepta los aliases históricos.

### 2.6 Protocolo de coordinación aprobado para consumidores

El contrato 1.1.0 aprobado define la siguiente API reutilizable para que cada
consumidor aplique su cambio de negocio y Bitácora confirme, cancele o
reconcilie la auditoría sin acceso directo a MongoDB. Las cinco rutas también
están implementadas en NestJS:

```text
POST /interno/eventos-de-auditoria/preparar
POST /interno/eventos-de-auditoria/confirmar
POST /interno/eventos-de-auditoria/cancelar
POST /interno/eventos-de-auditoria/reconciliacion
GET  /interno/eventos-de-auditoria/{claveIdempotencia}
```

| Operación | Status runtime de éxito | Request y comportamiento runtime |
| --- | ---: | --- |
| `preparar` | `201` | Requiere `idOperacion`, `claveIdempotencia`, `idModulo`, `idUsuario`, `tipoAccion` y `descripcionAccion`; documentos anterior/actual son opcionales. Guarda `PENDIENTE` con fingerprint; repetición compatible devuelve la operación existente, y contenido distinto con la misma clave devuelve `409`. |
| `confirmar` | `200` | Requiere `claveIdempotencia` y `datosVerificados` para confirmar. Crea el evento histórico y devuelve su `idBitacora`; una repetición compatible devuelve el existente. |
| `cancelar` | `200` | Requiere `claveIdempotencia` y `motivo` (`CAMBIO_NO_APLICADO`, `DUPLICADO_SIN_CAMBIO` o `VALIDACION_NEGOCIO`); `datosVerificados` es opcional. |
| `reconciliacion` | `200` | Requiere `claveIdempotencia` y `resultado` (`APLICADO`, `NO_APLICADO`, `DESCONOCIDO` o `INCONSISTENTE`); `datosVerificados` es opcional. |
| Consulta de coordinación | `200` | Busca por `claveIdempotencia` dentro del `idConsumidor` autorizado; una operación de otro consumidor no se revela y responde `404`. |

Las respuestas de éxito están envueltas como `mensaje`, `folio` y `resultado`.
Los errores de transición usan `409`, una reserva expirada `410`, una operación
inexistente `404`, un payload inválido `400` y una coordinación deshabilitada o
no disponible `503`. La preparación responde `201` también en repetición
compatible porque el status está fijado en el handler.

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

La matriz de reconciliación aprobada compara el estado central mediante API,
la persistencia de negocio del consumidor y, si existe, su journal local. La
combinación `No aplicado + PENDIENTE` cancela; `Aplicado + PENDIENTE`
confirma; `Aplicado + CONFIRMADA` cierra como confirmado; `No aplicado +
CONFIRMADA` marca `INCONSISTENTE` y abre un incidente crítico; cualquier
resultado desconocido mantiene `REQUIERE_RECONCILIACION`. El consumidor es
responsable de conocer el resultado de negocio y Bitácora conserva el estado
central y el historial de transiciones.

El contrato está aprobado para que los consumidores inicien implementación.
Esto no habilita tráfico productivo. Para habilitar la coordinación en
ambientes distintos de test se requiere `LOGBOOK_COORDINATION_ENABLED=true` y
que `LOGBOOK_COORDINATION_GATES` contenga los seis gates requeridos:
`security,data,persistence,idempotency,rollback,cutover`. En cualquier ambiente
el feature flag debe ser explícito; su valor predeterminado es `false`.

Antes de habilitar persistencia coordinada, debe existir el índice único
`{ idConsumidor: 1, claveIdempotencia: 1 }` en
`LOGBOOK_COORDINATION_COLLECTION`. El runtime sólo intenta crearlo al iniciar
si `LOGBOOK_COORDINATION_INDEX_MANAGEMENT=true`; la colección comparte
`LOGBOOK_DB` con la colección histórica.

Los consumidores deben completar sus pruebas de integración, persistir su propio
resultado de negocio/journal cuando aplique, reutilizar `claveIdempotencia` en
reintentos y no acceder directamente a las colecciones. La política de timeout
y retry del cliente debe considerar que el registro simple usa `1,000 ms` y un
intento, y que la reserva coordinada predeterminada dura `120,000 ms`.

## 3. Seguridad AS-IS y trazabilidad

| Tema                    | Hecho/evidencia                                                                                                        | Interpretación e impacto                                                                                   |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Protección de `/api/**` | `WebSecurityConfig.java:72-83` exige `ROLE_DIVISAS_PORTAL`; endpoints públicos no incluyen Bitácora.                   | Las dos consultas requieren autenticación y autorización global.                                           |
| JWT                     | `AuthTokenFilter.java:41-83` extrae JWT, valida firma/expiración y carga el principal; además compara IP y User-Agent. | No se debe inferir un IdP, issuer, audience, JWKS o scopes no demostrados.                                 |
| Contexto del evento     | El filtro toma `x-id-usuario` y `x-id-modulo` para el principal.                                                       | El módulo y usuario del evento dependen del contexto de sesión; se requiere contrato equivalente.          |
| 401                     | `AuthEntryPointJwt.java:23-46`.                                                                                        | Debe conservarse una respuesta pública compatible sin token ni causa sensible.                             |
| 403                     | `AuthAccessDeniedHandler` y regla de autorización global.                                                              | Debe probarse que no se consulta ni modifica información antes del rechazo.                                |
| CORS/CSRF/sesión        | CORS wildcard con credenciales, CSRF deshabilitado, sesión stateless.                                                  | Es evidencia AS-IS, no una decisión TO-BE. La estrategia de seguridad está aprobada; cualquier endurecimiento requiere un cambio versionado y un gate técnico separado.                   |
| Headers/logs            | `LogApp` limpia caracteres de control, pero el flujo legacy debe revisarse para evitar cuerpos, PII o credenciales.    | No copiar logs reales; conservar sólo `idCorrelacion` e identificadores funcionales mínimos. |

Todas las rutas de Logbook conservan los headers corporativos configurables `token` y
`x-id-acceso`, y agregan el contrato fijo de `x-id-consumidor`. Se acepta como premisa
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
| `MonitoreoClientes.bitacoraPortalDivisas`                                                              | Bitácora, bajo coordinación de Monitoreo de operaciones; ownership documental incluido en la estrategia aprobada del 10/12/2026.         | `BitacoraDao`; consumidores internos vía `BitacoraServiceImpl`.            | `logbook` sólo debe acceder mediante su puerto; no dual-write.     |
| `MonitoreoClientes.operacionesAuditoria`                                                               | Bitácora, bajo coordinación de Monitoreo de operaciones; estrategia de datos, retención e índice aprobada el 10/12/2026. | Consumidores internos únicamente mediante las cinco rutas de coordinación. | Acceso directo bloqueado; requiere índice único y ACL provisionados antes del cutover.   |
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
| Respuestas             | La lista no expone documentos de detalle; el endpoint individual NestJS sí los devuelve cuando existen. La clasificación de exposición y soporte queda como gate de datos. |
| Logs corporativos       | Sólo metadatos derivados de `idCorrelacion`, operación, estado y latencia; no existe un colector local y nunca se registran cuerpos completos, tokens, credenciales, headers o PII no necesaria. |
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
- el índice único compuesto runtime `idConsumidor + claveIdempotencia` permitió la misma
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

### 6.5 Guía de verificación de integración corporativa

La evidencia reproducible de composición, versiones efectivas, fixtures,
regresiones, configuración, health, smoke, límites y reversión está en
[`docs/migration/corporate-integration.md`](../migration/corporate-integration.md).
Los comandos de esa guía usan material sintético y no autorizan tráfico
productivo, persistencia compartida ni ejecución de SUPERVISER.

## 7. Gaps, gates y rollback

### Gaps abiertos

1. Owner formal y ACL de `MonitoreoClientes.bitacoraPortalDivisas`.
2. Inventario operativo y transición coordinada de consumidores hacia el header
   canónico `x-id-consumidor`; `consumerId` no es aceptado por el runtime nuevo.
3. Sincronización del YAML con el DTO runtime del registro simple:
   transporte `descripcion` y persistencia `descripcionAccion`.
4. Evidencia de implementación de la política aprobada de timeout, expiración,
   reconciliación y retry de la sección 11.
5. Evidencia de implementación de la política aprobada de PII, retención,
   detalle individual y purga.
6. Paridad Java/NestJS contra tráfico controlado; la compatibilidad DocumentDB
   se asume aprobada y cualquier contradicción abre un gate.
7. Criterios cuantitativos de latencia, error, duplicidad y disponibilidad.

### Gate de migración

No se autoriza dual-write, shadow con escrituras, cambio de owner ni cambio de
seguridad hasta cerrar los gaps anteriores y completar los gates funcionales,
de arquitectura, seguridad y datos. La estrategia ya cuenta con aprobación
explícita del 10/12/2026.

### Rollback

El despliegue del contrato `x-id-consumidor` se realiza por versión y routing. Antes
de dirigir tráfico se inventariarán los consumidores y se cargarán únicamente
sus identificadores canónicos aprobados en `LOGBOOK_ALLOWED_CONSUMERS`. Durante
la transición se observan tasas de éxito, `401/403`, errores y latencia con
`x-id-correlacion`, sin registrar identidades ni la allowlist.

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
