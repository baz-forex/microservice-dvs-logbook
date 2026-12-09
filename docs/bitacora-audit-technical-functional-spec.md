# Especificación técnica funcional

## Integración transaccional de microservicios con Bitácora

**Cambio de referencia:** `integrate-siex-bitacora-audit`  
**Servicio auditor:** `microservice-dvs-logbook`  
**Primer consumidor de referencia:** `microservice-dvs-siex`  
**Alcance:** contrato reutilizable para microservicios consumidores de
Bitácora  
**Estado:** especificación técnica funcional alineada a la publicación candidata
`Portal-Divisas-Configuraciones-Bitacora` v1.0.0; su aprobación normativa se
registra en `docs/contract/logbook-inventory.md` y no se duplica aquí.

**Regla de versionado:** cualquier cambio posterior a la aprobación del
contrato debe publicar una nueva versión o una decisión de compatibilidad
aprobada. Este documento describe diseño, operación, seguridad, pruebas y
reconciliación; el inventario de contrato es la fuente normativa para la
superficie pública.

La plantilla reutilizable para implementar el lado consumidor está en
`docs/consumers/AI-PROMPT-audit-coordination.md`.

El header contractual de correlación es `x-id-correlacion`, que es el único
header de correlación que lee el runtime. Si no se envía, el servicio genera
uno y lo propaga. `x-correlation-id` se conserva únicamente como evidencia
histórica: no funciona como alias ni como valor de fallback.

### Estado de implementación de la coordinación

La coordinación ya cuenta con implementación NestJS en este repositorio:
preparación, confirmación, cancelación, consulta por clave y reconciliación,
con persistencia en `operacionesAuditoria`, historial append-only, idempotencia
por consumidor y clave, y estados/motivos en español. La API está protegida por
`AuditConsumerGuard` y deshabilitada por defecto. Su habilitación requiere
`LOGBOOK_COORDINATION_ENABLED=true` y, fuera de pruebas, todos los gates
`security,data,persistence,idempotency,rollback,cutover`.

El YAML v1.0 se alinea con el DTO implementado: el campo de resultado es
`resultado`. No se aceptan `idOperacion`, `motivo` ni `idCorrelacion` en el body
de reconciliación; la correlación se transporta por el contexto/header.

## 1. Objetivo

Definir un contrato corporativo reutilizable para que los microservicios que
administran datos de negocio puedan registrar auditorías síncronas en Bitácora
sin acceder directamente a su base de datos, evitando:

- auditorías duplicadas;
- cambios de negocio sin auditoría;
- eventos de auditoría para cambios que nunca ocurrieron;
- pérdida silenciosa de trazabilidad;
- exposición de secretos, headers sensibles o PII innecesaria.

Bitácora es una capacidad transversal y dueña de su propia persistencia. No es
dueña de las colecciones de los consumidores.

### 1.1 Levantamiento del contrato vigente

Esta sección congela la evidencia disponible para separar el contrato actual de
las propuestas de coordinación descritas más adelante. Los valores de
identidad, correlación, tokens y documentos de ejemplo son sintéticos.

| Elemento solicitado                                 | Evidencia vigente                                                                                                                                                                                                                                                            | Resultado del levantamiento                                                                                                                                                                                                                                                                                                                                                                                                          |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Controllers y DTOs actuales de Bitácora             | NestJS: `src/modules/logbook/presentation/logbook.controller.ts`, `audit-event.dto.ts`, `audit-query.dto.ts` y `audit-response.mapper.ts`. Java legacy: `BitacoraController.java`, `BitacoraRequest` y `BitacoraServiceImpl` en el repositorio hermano `api-portal-divisas`. | NestJS expone `POST /interno/eventos-de-auditoria`, `POST /api/bitacora` y `GET /api/bitacora/:idBitacora`. Java legacy sólo expone las dos consultas HTTP; el registro se invoca internamente.                                                                                                                                                                                                                                      |
| OpenAPI/Swagger                                     | `docs/portal-divisas-configuraciones-v1_0.yaml`.                                                                                                                                                                                                                             | Swagger/OpenAPI 2.0, `info.version: 1.0.0`, base path `/portal-divisas/configuraciones/bitacora/v1`. Es el contrato actual documentado del proyecto, pendiente de aprobación como versión normativa final.                                                                                                                                                                                                                           |
| Clientes Java                                       | Invocaciones estáticas a `BitacoraServiceImpl.registrar(...)` y `registrarCambioEstatus(...)` en 23 archivos productivos del monolito, agrupados en los contextos legacy `Catalogos`, `Core`, `Digital`, `SIEX`, `TEF` y `Usuarios`.                                         | No existe un cliente HTTP Java para registrar eventos ni un endpoint legacy de escritura que los consumidores deban invocar. Estas referencias describen llamadas internas al servicio del monolito; no representan módulos locales ni integraciones HTTP actuales de este microservicio. Los consumidores conservan ownership de sus datos.                                                                                         |
| Colecciones y documentos existentes                 | La persistencia histórica declarada es `MonitoreoClientes.bitacoraPortalDivisas`.                                                                                                                                                                                            | No hay documentos producidos por los nuevos endpoints HTTP en Legacy Java porque el registro ocurría mediante servicio interno. Cualquier documento histórico existente en la colección no se toma como respuesta de endpoint ni como fixture de paridad; no se modifica ni se copia.                                                                                                                                                |
| Colección Bruno                                     | `../coleccion-bruno-apd/LEGACY/BITACORA/004-getBitacoraPorId.yml` y `005-getBitacoraPorFecha.yml`.                                                                                                                                                                           | La carpeta `../coleccion-bruno-apd/BITÁCORA/RECONCILIACIONES/` ya existe, pero al levantar este contrato sólo contiene `folder.yml`; los requests de los nuevos endpoints aún están pendientes de habilitación.                                                                                                                                                                                                                      |
| Consumidores productivos                            | Inventario de `BitacoraServiceImpl` y sección 2 de este documento.                                                                                                                                                                                                           | El alcance incluye todos los bounded contexts ya documentados; SIEX es el primer consumidor de referencia, no el único consumidor productivo.                                                                                                                                                                                                                                                                                        |
| Respuestas reales anonimizadas                      | `tests/http.test.ts`, `tests/error-filter.test.ts`, `tests/contract/negative-matrix.test.ts` y `tests/fixtures/java-responses.json`.                                                                                                                                         | Hay evidencia HTTP sintética y anonimizada de `201`, `200`, `400`, `401`, `403`, `404` y `409`; no se publican tokens, PII, headers reales ni documentos de negocio. La cobertura de respuestas no vacías Java/Nest sigue limitada por la diferencia histórica de identificadores.                                                                                                                                                   |
| Headers requeridos actualmente                      | `docs/portal-divisas-configuraciones-v1_0.yaml`, `src/main.ts`, `src/config/config.ts`, guards y pruebas HTTP.                                                                                                                                                               | `token` y `x-id-acceso` son configurables y requeridos por la seguridad corporativa; el runtime usa `x-id-consumidor` para autorización local. `x-id-correlacion` es opcional y se genera/propaga para trazabilidad cuando no se envía. `consumerId` y `x-correlation-id` son nombres históricos, no aliases aceptados. La colección Bruno legacy usa `Authorization: Bearer` y no representa por sí sola el contrato NestJS actual. |
| Envelope de Portal-Divisas-Configuraciones-Bitacora | `src/common/response.ts`, `response.interceptor.ts`, `all-exceptions.filter.ts` y `docs/portal-divisas-configuraciones-v1_0.yaml`.                                                                                                                                           | El envelope contiene `codigo`, `mensaje`, `folio` y opcionalmente `info`, `detalles` y `resultado`; usa códigos `{status}.Portal-Divisas-Configuraciones-Bitacora.{status}`. El registro `201` devuelve `resultado.id` dentro del envelope exitoso.                                                                                                                                                                                  |

#### Respuestas sintéticas de referencia

Registro exitoso del endpoint interno:

```json
{
  "codigo": "200.Portal-Divisas-Configuraciones-Bitacora.200",
  "mensaje": "Operación exitosa.",
  "folio": "synthetic-correlation-001",
  "resultado": { "id": "65a160800000000000000001" }
}
```

Consulta exitosa de lista, sin exponer los documentos anterior/actual:

```json
{
  "codigo": "200.Portal-Divisas-Configuraciones-Bitacora.200",
  "mensaje": "Operación exitosa.",
  "folio": "synthetic-correlation-002",
  "resultado": [
    {
      "id": "65a160800000000000000001",
      "idModulo": "TEF/DIVISAS",
      "idUsuario": "synthetic-functional-user",
      "tipoAccion": "EDITAR",
      "descripcionAccion": "Cambio sintético",
      "detalle": true
    }
  ]
}
```

Consulta sin resultados:

```json
{
  "codigo": "404.Portal-Divisas-Configuraciones-Bitacora.404",
  "mensaje": "No existe información.",
  "folio": "synthetic-correlation-003",
  "info": "https://baz-developer.bancoazteca.com.mx/info#404.Portal-Divisas-Configuraciones-Bitacora.404",
  "detalles": ["No existe informacion."]
}
```

Estos ejemplos documentan forma y campos, no datos reales ni una garantía de
paridad histórica con Java. La creación de requests en Bruno para
`BITÁCORA/RECONCILIACIONES` queda como actividad posterior a la aprobación del
contrato reutilizable.

### 1.2 Nombres canónicos aprobados

La siguiente nomenclatura queda aprobada explícitamente por el owner de
Bitácora mediante correo corporativo. El correo es la evidencia de aprobación;
no se copian al repositorio nombres, direcciones, tokens, headers reales ni
otros datos de identidad.

| Concepto                     | Nombre canónico aprobado | Ubicación y regla                                                                                          |
| ---------------------------- | ------------------------ | ---------------------------------------------------------------------------------------------------------- |
| Header del consumidor        | `x-id-consumidor`        | Header HTTP requerido del contrato nuevo. No se recibe `idConsumidor` dentro del payload.                  |
| Identificador del consumidor | `idConsumidor`           | Campo canónico de persistencia y coordinación; su valor se obtiene del header `x-id-consumidor`.           |
| Correlación                  | `idCorrelacion`          | Campo contractual para correlación de consumidor, Bitácora y coordinación.                                 |
| Identificador de solicitud   | `x-id-solicitud`         | Header HTTP opcional para diagnóstico de una solicitud específica.                                         |
| Identificador de traza       | `x-id-traza`             | Header HTTP opcional para diagnóstico de una traza distribuida.                                            |
| Descripción                  | `descripcionAccion`      | Campo contractual de la acción auditada, tanto en coordinación como en el evento histórico nuevo.          |
| Identificador de operación   | `idOperacion`            | Identifica la operación de coordinación en el consumidor; no sustituye a la clave de idempotencia.         |
| Clave de idempotencia        | `claveIdempotencia`      | Identifica de forma idempotente la operación dentro de `idConsumidor`; participa en la unicidad compuesta. |

#### Nombres anteriores conservados únicamente por compatibilidad

| Nombre anterior         | Equivalencia                       | Tratamiento                                                                                                                                                                                                                       |
| ----------------------- | ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `consumerId`            | `x-id-consumidor` / `idConsumidor` | Nombre usado por el runtime NestJS actual y por evidencia histórica; no es el nombre canónico del contrato nuevo. Puede aceptarse solo durante una transición versionada y no debe coexistir ambiguamente en una misma operación. |
| `idCorrelacion`         | `idCorrelacion`                    | Nombre canónico del contrato; el cambio del nombre interno en runtime requiere un cambio OpenSpec controlado.                                                                                                                     |
| `descripcion`           | `descripcionAccion`                | Nombre del request actual del endpoint simple; se conserva solo para compatibilidad de la versión existente mientras el contrato nuevo usa `descripcionAccion`.                                                                   |
| `Authorization: Bearer` | `token`                            | Forma observada en Bruno/Java legacy; se conserva como evidencia histórica de autenticación y no cambia el nombre canónico configurable del proxy NestJS.                                                                         |

`idConsumidor` no debe agregarse al payload del consumidor: el proxy entrega
`x-id-consumidor` y Bitácora deriva el campo de persistencia. La persistencia
histórica puede contener `consumerId`; cualquier nuevo documento de
coordinación o evento debe utilizar `idConsumidor` conforme a esta decisión.

## 2. Consumidores identificados en Legacy Java

El inventario de `BitacoraServiceImpl` identificó 23 archivos productivos del
monolito Java que invocan el servicio, agrupados en los siguientes contextos
legacy. Esta clasificación no afirma que esos módulos existan en este
microservicio ni que todos sean consumidores HTTP actuales de Logbook:

| Contexto consumidor | Ejemplos observados                                                        | Uso principal                                                |
| ------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------ |
| `Catalogos`         | `CatalogosServiceImpl`                                                     | Alta de divisas y referencias `idBitacoraAlta`.              |
| `Core`              | `ClientesDao`, `ConfiguracionesServiceImpl`, `PerfilDeClientesServiceImpl` | Agrupación, bloqueos y cambios de configuración de clientes. |
| `Digital`           | `ConfiguracionesDigitalServiceImpl`, `CotizacionesDao`                     | Parametría y cambios de estatus de cotizaciones.             |
| `SIEX`              | `ConfiguracionesServiceImpl`                                               | Altas y bajas de configuraciones de campos restringidos.     |
| `TEF`               | Regiones, segmentos, sucursales, límites, spreads y spots                  | Altas, actualizaciones, cambios de estatus y cargas.         |
| `Usuarios`          | `UsuariosServiceImpl`                                                      | Actualizaciones de usuarios.                                 |

Estos contextos son consumidores independientes dentro del monolito Java
observado. La integración de SIEX es el primer caso de implementación para el
contrato reutilizable entre microservicios, no el límite del contrato.

Cada consumidor conserva ownership de sus datos:

```text
Catalogos → colecciones de catálogos
Core      → colecciones de clientes y configuración
Digital   → colecciones digitales y cotizaciones
SIEX      → SIEX.catCamposRestringidos
TEF       → colecciones de regiones, segmentos, límites, etc.
Usuarios  → colecciones de usuarios
Bitácora  → MonitoreoClientes.bitacoraPortalDivisas
```

No debe existir acceso directo de un consumidor a la colección de Bitácora.

## 3. Definiciones generales

### 3.1 Servicio consumidor

Es el microservicio que posee el dato de negocio y aplica el cambio. Por
ejemplo, SIEX aplica un cambio en `SIEX.catCamposRestringidos` y TEF aplica un
cambio en una configuración de regiones o límites.

### 3.2 Aplicar el cambio de negocio

Significa ejecutar la operación de escritura en la persistencia propia del
servicio consumidor:

- alta;
- actualización;
- baja;
- cambio de estatus;
- propagación autorizada dentro del mismo bounded context.

El término funcional preferido es **aplicar el cambio**. “Mutar” sólo se
utiliza como término técnico equivalente.

### 3.3 Claves

| Campo               | Propósito                                                 |
| ------------------- | --------------------------------------------------------- |
| `idOperacion`       | Identifica la operación de coordinación en el consumidor. |
| `claveIdempotencia` | Relaciona al consumidor con Bitácora y evita duplicados.  |
| `idCorrelacion`     | Correlación del consumidor y del contrato de Bitácora.    |

`idCorrelacion` no debe utilizarse como clave de idempotencia.

### 3.4 Recomendación de estrategia de idempotencia

La recomendación es que el consumidor genere `claveIdempotencia` antes de la
primera llamada a Bitácora y la persista junto con su operación de negocio.
Bitácora valida y aplica la unicidad, pero no debe inventar una clave para un
request que no la recibió.

#### Generación de la clave

- Usar UUIDv7 como valor base, generado por el consumidor. UUIDv7 aporta
  unicidad práctica y orden temporal sin incluir datos de negocio o PII.
- Persistir la clave en el journal/outbox del consumidor antes de llamar a
  `preparar` o al endpoint simple de registro. Todos los reintentos de la
  misma operación deben reutilizar exactamente ese valor.
- Una operación lógica produce una sola clave. Si una solicitud cambia varios
  campos de la misma entidad dentro de una transacción de negocio, se usa una
  clave para la operación completa; no una clave por campo.
- En lotes, cada elemento que pueda confirmarse, cancelarse o reconciliarse de
  forma independiente debe tener su propia clave. El lote puede conservar una
  correlación común, pero no compartir la clave de idempotencia.
- Si el negocio exige procesar campos de forma independiente, la clave debe
  representar explícitamente el campo, por ejemplo mediante un identificador
  de operación del consumidor y una ruta de campo estable. No se recomienda
  derivarla de la posición del campo ni del orden del JSON.

Formato recomendado de referencia:

```text
UUIDv7: 01936f2e-7b4a-7c01-a2f4-4a0c9f0e1001
```

La clave es opaca para Bitácora. No debe contener usuario, cuenta, documento,
valor anterior, valor nuevo ni ningún dato sensible. `idOperacion` puede
relacionar la clave con el journal del consumidor, pero no la sustituye.

#### Huella de la operación

El consumidor debe calcular una `huellaOperacion` SHA-256 sobre una
representación canónica del comando. La huella se conserva en
`operacionesAuditoria` y sirve para distinguir un reintento idéntico de una
reutilización incorrecta de la clave.

La representación canónica debe incluir los datos semánticos inmutables de la
operación, al menos `idOperacion`, `idModulo`, `idUsuario`, `tipoAccion`,
`descripcionAccion`, `datosAnteriores` y `datosActuales`, con claves JSON
ordenadas y valores normalizados. Debe excluir `token`, headers, timestamps,
`x-id-correlacion`, campos de transporte y cualquier dato que pueda cambiar
entre reintentos. La huella no sustituye al índice único ni debe incluirse en
logs o respuestas públicas.

#### Comportamiento ante repetición

| Situación                                                          | Resultado recomendado                                                                                                                   | Escrituras permitidas              |
| ------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| Misma `idConsumidor + claveIdempotencia` y misma `huellaOperacion` | Repetición compatible. La coordinación devuelve el estado actual; el endpoint simple conserva el `409` histórico si así está congelado. | Cero escrituras nuevas.            |
| Misma clave con huella distinta                                    | `409` `IDEMPOTENCY_CONFLICT`. No se modifica la operación ni el evento histórico.                                                       | Cero escrituras nuevas.            |
| Misma clave en consumidores distintos                              | Operaciones independientes.                                                                                                             | Una escritura por consumidor.      |
| Clave ausente, vacía o fuera de límites                            | `400`. No se intenta generar una clave en Bitácora.                                                                                     | Cero escrituras.                   |
| Reintento después de timeout sin respuesta concluyente             | Consultar primero por `claveIdempotencia`; después repetir sólo la transición compatible.                                               | Como máximo la escritura original. |

Para los endpoints de coordinación, una repetición compatible de `preparar`,
`confirmar`, `cancelar` o `reconciliacion` puede responder `200` con el estado
ya persistido. El endpoint simple `POST /interno/eventos-de-auditoria`
conserva su contrato actual de `409` para una clave ya registrada; esa
diferencia debe permanecer explícita para no confundir registro histórico con
repetición de una transición de coordinación.

#### Índices y atomicidad

La colección central `MonitoreoClientes.operacionesAuditoria` debe tener este
índice único:

```javascript
{
  name: "ux_operacionesAuditoria_idConsumidor_claveIdempotencia",
  key: { idConsumidor: 1, claveIdempotencia: 1 },
  unique: true
}
```

La colección histórica `MonitoreoClientes.bitacoraPortalDivisas` debe conservar
la misma frontera de unicidad para el evento final, usando el nombre canónico
`idConsumidor`; si el almacenamiento legacy usa `consumerId`, el adaptador
debe mapearlo explícitamente y no crear una segunda semántica de identidad.
La creación o modificación de índices requiere aprobación de datos y no forma
parte de un assessment sin autorización.

La inserción de la operación y la creación del evento histórico deben ser
atómicas respecto de su propia colección y protegidas por el índice único. No
se debe confiar solamente en un `find` previo: dos requests concurrentes deben
competir en el índice y tratar el error de clave duplicada como reintento o
conflicto según la huella.

#### Prueba obligatoria de unicidad

Debe existir una prueba de integración con persistencia MongoDB/DocumentDB
sintética que:

1. cree una operación con una sola `idConsumidor`, `claveIdempotencia` y
   `huellaOperacion`;
2. envíe dos o más `preparar` concurrentes con el mismo contenido;
3. confirme la operación dos veces, también de forma concurrente;
4. verifique que existe un solo documento en `operacionesAuditoria`;
5. verifique que existe un solo documento en
   `bitacoraPortalDivisas` y un solo `idBitacora` devuelto;
6. repita la misma clave con datos distintos y verifique `409`
   `IDEMPOTENCY_CONFLICT`, sin documentos adicionales;
7. repita la misma clave con otro `idConsumidor` y verifique que se trata de
   una operación independiente.

La prueba debe ejecutarse con el índice único real habilitado, no con un mock
que sólo haga `find` previo. Debe usar valores sintéticos y limpiar las
colecciones temporales al finalizar.

## 4. Política por consumidor y operación

No todas las operaciones Legacy deben recibir automáticamente la misma
política. Cada consumidor debe declarar si la auditoría es:

| Política                | Comportamiento                                                          |
| ----------------------- | ----------------------------------------------------------------------- |
| `AUDITORIA_OBLIGATORIA` | El cambio no se considera exitoso sin auditoría confirmada.             |
| `AUDITORIA_DEGRADABLE`  | La operación puede continuar ante una falla, con alerta y trazabilidad. |
| `SIN_AUDITORIA`         | Sólo aplica cuando exista aprobación explícita y documentada.           |

La política debe definirse por bounded context, acción y caso de uso. Como
regla inicial, las altas, bajas, actualizaciones y cambios de estatus
administrativos deben tratarse como `AUDITORIA_OBLIGATORIA` hasta contar con
una aprobación diferente.

## 5. Estados de coordinación

### 5.1 Estados del servicio consumidor

| Estado                    | Descripción                                                     |
| ------------------------- | --------------------------------------------------------------- |
| `INICIADA`                | Se inició la operación en la colección central de coordinación. |
| `AUDITORIA_PREPARADA`     | Bitácora reservó el evento pendiente.                           |
| `CAMBIO_APLICADO`         | El consumidor confirmó el cambio efectivo en sus datos.         |
| `AUDITORIA_CONFIRMADA`    | Bitácora confirmó el evento final.                              |
| `AUDITORIA_CANCELADA`     | La reserva se canceló porque no hubo cambio efectivo.           |
| `EXPIRADA`                | La reserva venció antes de iniciar el cambio.                   |
| `REQUIERE_RECONCILIACION` | No se pudo determinar el resultado automáticamente.             |
| `INCONSISTENTE`           | Los datos del consumidor y Bitácora presentan contradicción.    |

`ESTADO_DESCONOCIDO` no es un estado persistente. Es una observación temporal
cuando una llamada termina sin respuesta concluyente. El consumidor debe
persistir `REQUIERE_RECONCILIACION`.

### 5.2 Estados de Bitácora

| Estado       | Descripción                                       |
| ------------ | ------------------------------------------------- |
| `PENDIENTE`  | Evento reservado, todavía no confirmado.          |
| `CONFIRMADA` | Evento asociado a un cambio efectivo confirmado.  |
| `CANCELADA`  | Reserva cancelada porque no hubo cambio efectivo. |
| `EXPIRADA`   | Reserva vencida sin inicio del cambio.            |

Los estados nuevos deben estar en español de México. Los nombres históricos
del documento de Bitácora se conservan por compatibilidad.

### 5.3 Estados de la colección central de coordinación

La colección central pertenece a la base `MonitoreoClientes` y se identifica
como `MonitoreoClientes.operacionesAuditoria`. Esta es la única colección donde
Bitácora persiste el estado técnico de la coordinación, su estado funcional
normalizado y el historial de transiciones.

La colección `operacionesAuditoria` conserva la transición completa. Su estado
actual puede ser:

| Estado                    | Descripción                                                         |
| ------------------------- | ------------------------------------------------------------------- |
| `INICIADA`                | Se recibió la solicitud de preparación.                             |
| `PENDIENTE`               | La operación fue preparada y espera confirmación o cancelación.     |
| `CONFIRMADA`              | El consumidor confirmó que aplicó el cambio.                        |
| `CANCELADA`               | El consumidor confirmó que no hubo cambio efectivo.                 |
| `EXPIRADA`                | La reserva venció sin una transición concluyente.                   |
| `REQUIERE_RECONCILIACION` | Existe una respuesta incierta o una caída durante la coordinación.  |
| `INCONSISTENTE`           | El estado de Bitácora y el dato del consumidor son contradictorios. |

El campo `historialTransiciones` conserva todos los cambios de estado,
incluidos los motivos y fechas, aunque el estado actual sea terminal.

### 5.4 Máquina de estados congelada

La máquina utiliza dos nombres coordinados para evitar una ruptura del
contrato existente:

- `estadoAuditoria`: estado técnico persistido por Bitácora en
  `operacionesAuditoria`.
- `estadoCambio`: estado funcional que el consumidor utiliza para describir
  el ciclo del cambio de negocio.

Los estados técnicos anteriores se conservan en persistencia y en los
contratos ya documentados. Los nombres `CAMBIO_*` son la nomenclatura
funcional aprobada para SIEX y los demás consumidores.

#### 5.4.1 Máquina de Bitácora

```text
PENDIENTE ────────────────> CAMBIO_PENDIENTE
  ├── CONFIRMADA ────────> CAMBIO_CONFIRMADO
  ├── CANCELADA ─────────> CAMBIO_CANCELADO
  └── EXPIRADA ──────────> CAMBIO_PENDIENTE
```

| Estado técnico de Bitácora | `estadoCambio` canónico | Quién lo produce                                                   | ¿Terminal?                                               |
| -------------------------- | ----------------------- | ------------------------------------------------------------------ | -------------------------------------------------------- |
| `PENDIENTE`                | `CAMBIO_PENDIENTE`      | Preparación aceptada                                               | No                                                       |
| `CONFIRMADA`               | `CAMBIO_CONFIRMADO`     | Confirmación o reconciliación con cambio aplicado                  | Sí                                                       |
| `CANCELADA`                | `CAMBIO_CANCELADO`      | Cancelación o reconciliación sin cambio aplicado                   | Sí                                                       |
| `EXPIRADA`                 | `CAMBIO_PENDIENTE`      | Expiración automática de la reserva; no cambia el estado funcional | Sí para transición normal; puede requerir reconciliación |

En cada documento de `operacionesAuditoria`, la fila correspondiente se
representa como un par de campos: por ejemplo,
`estadoAuditoria: "PENDIENTE"` junto con
`estadoCambio: "CAMBIO_PENDIENTE"`. `historialTransiciones` permanece en el
mismo documento. La colección histórica `bitacoraPortalDivisas` no recibe estos
campos.

La transición normal sólo permite salir de `PENDIENTE` hacia `CONFIRMADA`,
`CANCELADA` o `EXPIRADA`. Una repetición compatible conserva el estado y no
crea una transición duplicada. Una transición incompatible responde `409`; la
expiración no borra la operación ni su historial.

#### 5.4.2 Máquina del consumidor: SIEX y demás consumidores

El consumidor conserva el estado de su operación de negocio y Bitácora
conserva el estado técnico de la reserva. Los nombres funcionales son:

```text
INICIADA                    ──> CAMBIO_INICIADO
AUDITORIA_PREPARADA         ──> AUDITORIA_PREPARADA
CAMBIO_SIEX_APLICADO        ──> CAMBIO_APLICADO
AUDITORIA_CONFIRMADA        ──> AUDITORIA_CONFIRMADA
AUDITORIA_CANCELADA         ──> AUDITORIA_CANCELADA
REQUIERE_RECONCILIACION     ──> CAMBIO_REQUIERE_RECONCILIACION
INCONSISTENTE               ──> CAMBIO_INCONSISTENTE
```

`CAMBIO_SIEX_APLICADO` es el nombre específico de SIEX. Para otro consumidor
se sustituye `SIEX` por su código aprobado, pero el estado funcional
normalizado sigue siendo `CAMBIO_APLICADO`.

| Estado del consumidor     | Estado funcional normalizado     | Transición esperada                                       |
| ------------------------- | -------------------------------- | --------------------------------------------------------- |
| `INICIADA`                | `CAMBIO_INICIADO`                | Inicio del caso de uso antes de llamar a Bitácora         |
| `AUDITORIA_PREPARADA`     | `AUDITORIA_PREPARADA`            | Bitácora respondió `PENDIENTE`                            |
| `CAMBIO_SIEX_APLICADO`    | `CAMBIO_APLICADO`                | SIEX confirmó escritura efectiva en su persistencia       |
| `AUDITORIA_CONFIRMADA`    | `AUDITORIA_CONFIRMADA`           | Bitácora respondió `CONFIRMADA` y existe evento histórico |
| `AUDITORIA_CANCELADA`     | `AUDITORIA_CANCELADA`            | Bitácora respondió `CANCELADA` sin evento histórico       |
| `REQUIERE_RECONCILIACION` | `CAMBIO_REQUIERE_RECONCILIACION` | Timeout, respuesta inconclusa o estado no determinable    |
| `INCONSISTENTE`           | `CAMBIO_INCONSISTENTE`           | El dato del consumidor contradice el estado de Bitácora   |

La secuencia esperada del consumidor es:

```text
INICIADA
  → AUDITORIA_PREPARADA
  → CAMBIO_SIEX_APLICADO
  → AUDITORIA_CONFIRMADA
```

Ramas permitidas:

```text
AUDITORIA_PREPARADA → AUDITORIA_CANCELADA
AUDITORIA_PREPARADA → REQUIERE_RECONCILIACION
REQUIERE_RECONCILIACION → AUDITORIA_CONFIRMADA
REQUIERE_RECONCILIACION → AUDITORIA_CANCELADA
REQUIERE_RECONCILIACION → INCONSISTENTE
```

No se permite saltar a `AUDITORIA_CONFIRMADA` sin evidencia de cambio
efectivo, ni regresar desde un estado terminal sin una reconciliación y una
decisión operativa registradas. `CAMBIO_INCONSISTENTE` requiere incidente y
no se resuelve ocultando o modificando el evento histórico.

#### 5.4.3 Correlación entre ambas máquinas

| Consumidor                | Bitácora técnica                   | Resultado funcional                                 |
| ------------------------- | ---------------------------------- | --------------------------------------------------- |
| `AUDITORIA_PREPARADA`     | `PENDIENTE`                        | `CAMBIO_PENDIENTE`                                  |
| `CAMBIO_SIEX_APLICADO`    | `PENDIENTE`                        | `CAMBIO_APLICADO`; todavía falta confirmar Bitácora |
| `AUDITORIA_CONFIRMADA`    | `CONFIRMADA`                       | `CAMBIO_CONFIRMADO` y `AUDITORIA_CONFIRMADA`        |
| `AUDITORIA_CANCELADA`     | `CANCELADA`                        | `CAMBIO_CANCELADO` y `AUDITORIA_CANCELADA`          |
| `REQUIERE_RECONCILIACION` | `EXPIRADA` o estado no concluyente | `CAMBIO_REQUIERE_RECONCILIACION`                    |
| `INCONSISTENTE`           | Contradicción con cualquier estado | `CAMBIO_INCONSISTENTE`                              |

La matriz anterior es contractual para la coordinación; no autoriza acceso
directo del consumidor a las colecciones de Bitácora.

## 6. Persistencia de Bitácora

La colección existente es:

```text
MonitoreoClientes.bitacoraPortalDivisas
```

Los documentos históricos conservan campos como:

```text
_id
idModulo
idUsuario
nombre
apellidoPaterno
apellidoMaterno
tipoAccion
descripcionAccion
idConsumidor
claveIdempotencia
idCorrelacion
datosAnteriores
datosActuales
```

Esta colección conserva el evento histórico/final de auditoría. No debe
utilizarse para guardar el estado intermedio del protocolo ni el historial de
transiciones entre un consumidor y Bitácora.

### 6.1 Nueva colección central de coordinación

Bitácora debe crear una colección nueva, común para todos los consumidores:

```text
MonitoreoClientes.operacionesAuditoria
```

Esta colección será propiedad de Bitácora y será la fuente central para
guardar el estado actual y el historial completo de la coordinación:

```text
PREPARAR → CONFIRMAR
PREPARAR → CANCELAR
PREPARAR → EXPIRAR
```

La configuración debe mantener separadas las dos colecciones:

```dotenv
LOGBOOK_DB=MonitoreoClientes
LOGBOOK_COLLECTION=bitacoraPortalDivisas
LOGBOOK_COORDINATION_COLLECTION=operacionesAuditoria
```

`LOGBOOK_COLLECTION` identifica el evento histórico final. La variable
`LOGBOOK_COORDINATION_COLLECTION` identifica la colección de reservas,
idempotencia, estados, expiración e historial; no se debe reutilizar la
colección histórica para guardar el protocolo.

Documento sugerido:

```json
{
  "_id": "ObjectId",
  "identificadorOperacion": "ObjectId",
  "idConsumidor": "microservice-dvs-siex",
  "claveIdempotencia": "clave-sintetica",
  "idModulo": "CONTEXTO/OPERACION",
  "idUsuario": "usuario-sintetico",
  "idCorrelacion": "correlacion-sintetica",
  "tipoAccion": "REGISTRAR",
  "descripcionAccion": "Cambio sintético de configuración",
  "estadoAuditoria": "PENDIENTE",
  "fechaCreacion": "2026-12-04T12:00:00.000Z",
  "fechaActualizacion": "2026-12-04T12:00:00.000Z",
  "fechaExpiracion": "2026-12-04T12:02:00.000Z",
  "fechaConfirmacion": null,
  "fechaCancelacion": null,
  "historialTransiciones": [
    {
      "estadoAnterior": "INICIADA",
      "estadoNuevo": "PENDIENTE",
      "fecha": "2026-12-04T12:00:00.000Z",
      "motivo": "RESERVA_CREADA"
    }
  ]
}
```

La colección debe tener un índice único compuesto por:

```text
idConsumidor + claveIdempotencia
```

El campo `idCorrelacion` debe conservarse en el documento de coordinación
cuando esté disponible. El campo `descripcionAccion` debe utilizarse tanto en
el payload HTTP como en la persistencia.

Los documentos `datosAnteriores` y `datosActuales` deben contener sólo los
datos mínimos del cambio y respetar la clasificación de información del
bounded context consumidor.

### 6.2 Propuesta de esquema de persistencia

La persistencia propuesta separa dos responsabilidades que no deben mezclarse:

| Colección                                 | Responsabilidad                                                         | Retención funcional                                                       |
| ----------------------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `MonitoreoClientes.bitacoraPortalDivisas` | Evento histórico/final de auditoría consultable por el contrato legacy. | La define el owner de datos; no se elimina por expiración de una reserva. |
| `MonitoreoClientes.operacionesAuditoria`  | Estado de coordinación, idempotencia e historial de transiciones.       | Conserva evidencia de la coordinación conforme a la retención aprobada.   |

Bitácora es dueña de ambas colecciones, sus índices, mappers, reglas de
retención y acceso. SIEX y los demás consumidores sólo invocan los endpoints
autorizados; no consultan, escriben ni crean índices directamente en MongoDB o
DocumentDB de Bitácora.

#### 6.2.1 Campos del evento histórico

Los nuevos eventos deben escribir los nombres canónicos siguientes:

| Campo                                          | Requerido para nuevos eventos       | Regla                                                               |
| ---------------------------------------------- | ----------------------------------- | ------------------------------------------------------------------- |
| `_id`                                          | Sí, generado por MongoDB/DocumentDB | Identificador público hexadecimal de 24 caracteres en la respuesta. |
| `idConsumidor`                                 | Sí                                  | Se deriva de `x-id-consumidor`; no se acepta desde el body.         |
| `claveIdempotencia`                            | Sí                                  | Parte de la unicidad compuesta.                                     |
| `idModulo`                                     | Sí                                  | Módulo funcional del evento.                                        |
| `idUsuario`                                    | Sí                                  | Identidad funcional, distinta del consumidor técnico.               |
| `tipoAccion`                                   | Sí                                  | `CONSULTAR`, `REGISTRAR`, `EDITAR` o `ELIMINAR`.                    |
| `descripcionAccion`                            | Sí                                  | Descripción validada de la acción.                                  |
| `idCorrelacion`                                | Sí                                  | Se obtiene del contexto o se genera en la frontera.                 |
| `fechaEvento`                                  | Sí para nuevos eventos              | Fecha UTC de creación del evento histórico.                         |
| `nombre`, `apellidoPaterno`, `apellidoMaterno` | No                                  | Sólo cuando la clasificación y el caso de uso lo justifiquen.       |
| `datosAnteriores`, `datosActuales`             | No                                  | Documentos mínimos, validados y sin operadores NoSQL.               |

La colección histórica no debe contener `estadoAuditoria`,
`historialTransiciones`, `fechaExpiracion` ni el journal de la coordinación.
El evento sólo se crea al confirmar un cambio efectivo o al resolver una
reconciliación como `APLICADO`.

#### 6.2.2 Campos de `operacionesAuditoria`

Campos obligatorios de cada operación nueva:

```text
_id
idOperacion
idConsumidor
claveIdempotencia
huellaOperacion
idModulo
idUsuario
tipoAccion
descripcionAccion
estadoAuditoria
estadoCambio
fechaCreacion
fechaActualizacion
fechaExpiracion
historialTransiciones
```

Campos opcionales o condicionales:

```text
idCorrelacion
nombre
apellidoPaterno
apellidoMaterno
datosAnteriores
datosActuales
idBitacora
fechaConfirmacion
fechaCancelacion
fechaReconciliacion
numeroIntentosReconciliacion
ultimoCodigoError
requiereIncidente
fechaRetencion
```

Reglas de fechas:

- Todas las fechas se almacenan en UTC como BSON Date; los ejemplos HTTP se
  serializan en ISO-8601 con `Z`.
- `fechaCreacion` se asigna una sola vez al crear la operación.
- `fechaActualizacion` cambia en cada transición aceptada.
- `fechaExpiracion` se calcula al preparar la operación con base en la reserva
  aprobada; no se extiende por reintentos ciegos.
- `fechaConfirmacion`, `fechaCancelacion` y `fechaReconciliacion` sólo se
  asignan cuando ocurre la transición correspondiente.
- `fechaRetencion` es distinta de `fechaExpiracion` y sólo se usa si el owner
  aprueba una política de eliminación posterior.

`historialTransiciones` es obligatorio y append-only. Cada elemento debe
contener `estadoAnterior`, `estadoNuevo`, `motivo`, `fecha` y,
cuando aplique, `idCorrelacion`. Nunca se debe sobrescribir una transición
previa para ocultar un timeout, un error o una inconsistencia.

### 6.3 Índices propuestos

Los índices nuevos requieren aprobación del owner de datos y no deben crearse
durante un assessment sin autorización explícita:

| Colección               | Índice                                            | Propósito                                                                                              |
| ----------------------- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `operacionesAuditoria`  | Único `{ idConsumidor: 1, claveIdempotencia: 1 }` | Garantiza una operación lógica por consumidor y clave.                                                 |
| `operacionesAuditoria`  | `{ idConsumidor: 1, idOperacion: 1 }`             | Consulta segura por operación del consumidor; único si `idOperacion` es estable dentro del consumidor. |
| `operacionesAuditoria`  | `{ estadoAuditoria: 1, fechaExpiracion: 1 }`      | Localiza reservas pendientes vencidas para el proceso de expiración.                                   |
| `bitacoraPortalDivisas` | Único `{ idConsumidor: 1, claveIdempotencia: 1 }` | Evita más de un evento histórico final por operación. Requiere reconciliar primero documentos legacy.  |
| `bitacoraPortalDivisas` | `{ idModulo: 1, fechaEvento: -1, idUsuario: 1 }`  | Soporta las consultas funcionales por módulo, fecha y usuario.                                         |

La existencia de un índice histórico equivalente con `consumerId` no autoriza
a los consumidores a leer la colección. El adaptador de Bitácora debe resolver
la compatibilidad entre `consumerId` e `idConsumidor`.

### 6.4 Estrategia de expiración

La expiración será lógica y ejecutada por Bitácora:

1. Un proceso interno busca operaciones `PENDIENTE` cuya `fechaExpiracion` ya
   venció usando el índice operativo.
2. Actualiza atómicamente el estado a `EXPIRADA`, agrega una transición y
   actualiza `fechaActualizacion`.
3. No elimina la operación ni crea un evento histórico.
4. Una consulta posterior devuelve `EXPIRADA`; el consumidor puede iniciar
   reconciliación.
5. Confirmar o cancelar después de expirar se rechaza con `410`, salvo el
   flujo explícito de reconciliación aprobado.

No se recomienda un índice TTL sobre `fechaExpiracion`, porque eliminaría la
evidencia antes de resolver timeouts e inconsistencias. Un TTL sólo podría
considerarse sobre `fechaRetencion`, después de definir retención, auditoría,
exportación y rollback. Nunca debe aplicarse TTL a la colección histórica sin
aprobación independiente del owner de datos.

### 6.5 Compatibilidad con documentos antiguos

La compatibilidad se implementa en el mapper de Bitácora, no en SIEX:

| Nombre legacy                    | Nombre canónico nuevo               | Regla                                                                                                                      |
| -------------------------------- | ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `consumerId`                     | `idConsumidor`                      | Se lee y se mapea en la frontera; los nuevos documentos escriben `idConsumidor`.                                           |
| `idCorrelacion`                  | `idCorrelacion`                     | Los nuevos documentos usan el nombre canónico; la migración de documentos históricos requiere un cambio OpenSpec separado. |
| `descripcion`                    | `descripcionAccion`                 | Se conserva sólo para lectura compatible del endpoint existente.                                                           |
| `moduleId`                       | `idModulo`                          | Se mapea sólo cuando exista evidencia del documento legacy.                                                                |
| `action`                         | `tipoAccion`                        | Se normaliza al enum contractual.                                                                                          |
| `previousState` / `currentState` | `datosAnteriores` / `datosActuales` | Se transforman mediante mapper explícito.                                                                                  |
| ausencia de `estadoAuditoria`    | evento histórico final              | No se inventa un estado de coordinación para un documento antiguo.                                                         |

Los documentos antiguos se leen sin backfill ni reescritura automática. Las
consultas legacy deben continuar devolviendo el envelope vigente. Todo evento
nuevo debe escribirse con nombres canónicos y no debe compartir el modelo de
dominio con los documentos legacy. Antes de crear un índice único histórico se
deben detectar y resolver duplicados o documentos incompatibles en un cambio
aprobado; este documento no autoriza backfill, migración ni modificación de
datos existentes.

### 6.6 Límites de ownership

Bitácora es la única dueña de `bitacoraPortalDivisas` y
`operacionesAuditoria`. SIEX conserva la propiedad de sus datos de negocio y,
si lo necesita, de su journal local; ese journal no sustituye la coordinación
central. La integración se realiza exclusivamente por los endpoints internos,
con ACL, idempotencia y correlación. Cualquier acceso directo de SIEX a
MongoDB de Bitácora es una violación de arquitectura y debe bloquearse en
revisión.

## 7. Journal local opcional del consumidor

El consumidor puede mantener un journal local para registrar el estado de su
propia operación de negocio, pero no debe duplicar ni sustituir la colección
central `operacionesAuditoria` de Bitácora.

Por ejemplo, SIEX podría utilizar:

```text
SIEX.journalCambios
```

Este journal local sirve para confirmar si el cambio de negocio se aplicó en
la persistencia del consumidor. La transición entre el consumidor y Bitácora
se mantiene en `MonitoreoClientes.operacionesAuditoria`.

Documento genérico sugerido:

```json
{
  "_id": "ObjectId",
  "identificadorOperacion": "ObjectId",
  "claveIdempotencia": "clave-sintetica",
  "estadoOperacion": "INICIADA",
  "accion": "REGISTRAR",
  "idModulo": "CONTEXTO/OPERACION",
  "idUsuario": "usuario-sintetico",
  "identificadorCorrelacion": "correlacion-sintetica",
  "datosCambio": {
    "entidad": "entidad-sintetica",
    "identificador": "identificador-sintetico"
  },
  "fechaCreacion": "2026-12-04T12:00:00.000Z",
  "fechaActualizacion": "2026-12-04T12:00:00.000Z",
  "fechaExpiracion": "2026-12-04T12:02:00.000Z",
  "numeroIntentosReconciliacion": 0,
  "ultimoCodigoError": null
}
```

La estructura específica de `datosCambio` corresponde al consumidor y no debe
convertirse en un modelo compartido de Bitácora. Si no se requiere un journal
local, el consumidor debe poder comprobar el estado directamente desde su
persistencia de negocio.

## 8. Contrato reutilizable de Bitácora

Bitácora debe conservar el endpoint simple existente y agregar un contrato
reutilizable:

```text
POST /interno/eventos-de-auditoria/preparar
POST /interno/eventos-de-auditoria/confirmar
POST /interno/eventos-de-auditoria/cancelar
POST /interno/eventos-de-auditoria/reconciliacion
GET  /interno/eventos-de-auditoria/{claveIdempotencia}
```

Todas las operaciones deben requerir:

```text
token
x-id-acceso
x-id-consumidor
```

La combinación `idConsumidor + claveIdempotencia` debe ser única.

### 8.1 Preparar

Recibe los datos mínimos de la operación y crea o recupera un registro de
coordinación `PENDIENTE`. Debe ser idempotente y conservar en el historial la
transición inicial `INICIADA → PENDIENTE`.

### 8.2 Confirmar

Sólo puede cambiar una operación `PENDIENTE` a `CONFIRMADA`. Repetir la
confirmación debe devolver el estado actual sin crear otro registro ni evento
histórico duplicado.

### 8.3 Cancelar

Sólo puede cancelar una operación que todavía no esté confirmada. No debe
borrar registros de coordinación ni eventos históricos.

### 8.4 Consultar

Debe permitir a cualquier consumidor autorizado resolver un timeout consultando
la operación central por `claveIdempotencia`, sin consultar directamente
MongoDB.

### 8.5 Reportar reconciliación

Debe permitir al consumidor informar de forma idempotente que una operación
requiere reconciliación o que fue identificada como `INCONSISTENTE`. Bitácora
debe actualizar el estado central y agregar la transición al historial sin
alterar ni borrar el evento histórico.

### 8.6 Contrato congelado de endpoints internos

Esta sección congela el contrato de coordinación para la versión 1.0. Las
cinco rutas siguientes forman parte del contrato aprobado para revisión; no se
consideran habilitadas en runtime hasta completar los gates de seguridad,
persistencia, pruebas de idempotencia y aprobación de cutover.

#### 8.6.1 Reglas comunes

Todas las rutas requieren HTTPS y los siguientes headers:

| Header                           | Requerido  | Regla                                                                                                                                    |
| -------------------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `token`                          | Sí         | Credencial del proxy corporativo. El servicio la valida antes de usar la identidad del consumidor. Nunca se registra su valor.           |
| `x-id-acceso`                    | Sí         | Identificador de acceso validado por la capa corporativa. Nunca se registra su valor.                                                    |
| `x-id-consumidor`                | Sí         | Identidad técnica inyectada por el proxy y validada contra `LOGBOOK_ALLOWED_CONSUMERS`. No se acepta desde el body.                      |
| `x-id-correlacion`               | No         | Correlación del consumidor. Si falta, Bitácora genera una correlación y la devuelve en `folio`; nunca se usa como clave de idempotencia. |
| `Content-Type: application/json` | Sí en POST | El body debe ser JSON UTF-8.                                                                                                             |

La autorización ocurre en este orden: autenticación de `token`, validación de
`x-id-acceso`, extracción confiable de `x-id-consumidor`, comprobación de la
allowlist y validación del payload. Una solicitud no autenticada responde
`401`; una identidad autenticada ausente, inválida o no permitida responde
`403`. Ninguna de las dos respuestas consulta o modifica Bitácora.

El timeout de conexión es `500 ms`, el timeout de cada llamada remota es `2 s`
y el presupuesto de la operación completa del consumidor es de `5–8 s`. Un
timeout no se interpreta como éxito: el consumidor debe consultar el estado y,
si no puede determinarlo, dejar la operación en `REQUIERE_RECONCILIACION`.
No se permiten reintentos ciegos.

Los errores usan el envelope `Portal-Divisas-Configuraciones-Bitacora` con `codigo`, `mensaje`, `folio`
y, cuando aplique, `info` y `detalles`. Los códigos públicos son:

|  HTTP | Uso                                                                                        |
| ----: | ------------------------------------------------------------------------------------------ |
| `400` | JSON inválido, campos faltantes, estado o transición no válidos, o propiedad no permitida. |
| `401` | `token` o autenticación corporativa ausente o inválida.                                    |
| `403` | `x-id-consumidor` ausente, no confiable o fuera de la allowlist.                           |
| `404` | No existe una operación para la clave y consumidor indicados.                              |
| `409` | Repetición incompatible con el estado actual o conflicto de idempotencia.                  |
| `410` | La reserva expiró y ya no puede recibir una transición normal.                             |
| `500` | Error interno no clasificable públicamente.                                                |
| `503` | Bitácora o una dependencia requerida no disponible.                                        |

Los bodies de error no contienen tokens, headers, documentos completos,
credenciales, PII innecesaria ni detalles de persistencia. Un request repetido
con la misma operación y el mismo contenido debe devolver el estado ya
persistido sin crear otra operación, transición o evento histórico.

#### 8.6.2 `POST /interno/eventos-de-auditoria/preparar`

**Propósito.** Reservar una operación antes de aplicar el cambio de negocio.

**Request completo:**

```json
{
  "idOperacion": "op-sintetica-001",
  "claveIdempotencia": "siex-campos-001",
  "idModulo": "SIEX/CAMPOS_RESTRINGIDOS",
  "idUsuario": "usuario-sintetico",
  "tipoAccion": "REGISTRAR",
  "descripcionAccion": "Alta sintética de campo restringido",
  "datosAnteriores": null,
  "datosActuales": { "entidad": "valor-sintetico" }
}
```

`idOperacion`, `claveIdempotencia`, `idModulo`, `idUsuario`, `tipoAccion` y
`descripcionAccion` son obligatorios. `datosAnteriores` y `datosActuales` son
opcionales. El consumidor no envía `idConsumidor`; Bitácora lo deriva de
`x-id-consumidor`. La correlación se toma del contexto/header, no del body.

**Respuesta exitosa:** HTTP `201`, transición `INICIADA → PENDIENTE`.

```json
{
  "codigo": "200.Portal-Divisas-Configuraciones-Bitacora.200",
  "mensaje": "Operación exitosa.",
  "folio": "corr-sintetica-001",
  "resultado": {
    "idOperacion": "op-sintetica-001",
    "claveIdempotencia": "siex-campos-001",
    "estadoAuditoria": "PENDIENTE",
    "estadoCambio": "CAMBIO_PENDIENTE",
    "fechaExpiracion": "2026-12-07T12:02:00.000Z"
  }
}
```

Una repetición compatible devuelve HTTP `200` con el estado `PENDIENTE`; no
crea otra reserva. Una clave usada por el mismo consumidor con otro contenido
devuelve `409`. Además de los errores comunes, puede devolver `400`, `401`,
`403`, `409`, `500` o `503`.

#### 8.6.3 `POST /interno/eventos-de-auditoria/confirmar`

**Propósito.** Confirmar que el consumidor aplicó efectivamente el cambio.

**Request completo:**

```json
{
  "claveIdempotencia": "siex-campos-001",
  "datosVerificados": { "entidad": "valor-sintetico" }
}
```

`claveIdempotencia` es obligatoria y `datosVerificados` es opcional en el DTO.
Para confirmar una operación pendiente, el caso de uso requiere evidencia
`datosVerificados`; sin ella rechaza la transición. El motivo de historial
`CAMBIO_APLICADO` lo genera Bitácora, no se envía en el request.

**Respuesta exitosa:** HTTP `200`, transición `PENDIENTE → CONFIRMADA` y
creación de un único evento en `bitacoraPortalDivisas`.

```json
{
  "codigo": "200.Portal-Divisas-Configuraciones-Bitacora.200",
  "mensaje": "Operación exitosa.",
  "folio": "corr-sintetica-001",
  "resultado": {
    "idOperacion": "op-sintetica-001",
    "claveIdempotencia": "siex-campos-001",
    "estadoAuditoria": "CONFIRMADA",
    "estadoCambio": "CAMBIO_CONFIRMADO",
    "idBitacora": "65a160800000000000000001"
  }
}
```

Una repetición compatible devuelve `200` con el mismo estado y el mismo
`idBitacora`, sin duplicar el evento. Confirmar una operación `CANCELADA`,
`EXPIRADA` o con otra clave devuelve `409` o `410` según corresponda. No se
confirma una operación que no esté en `PENDIENTE`.

#### 8.6.4 `POST /interno/eventos-de-auditoria/cancelar`

**Propósito.** Cerrar una reserva cuando el cambio no produjo una modificación
efectiva.

**Request completo:**

```json
{
  "claveIdempotencia": "siex-campos-001",
  "motivo": "CAMBIO_NO_APLICADO",
  "datosVerificados": { "estadoNegocio": "NO_APLICADO" }
}
```

`claveIdempotencia` y `motivo` son obligatorios. Los motivos
permitidos son `CAMBIO_NO_APLICADO`, `DUPLICADO_SIN_CAMBIO` y
`VALIDACION_NEGOCIO`; `datosVerificados` es opcional. La correlación se toma
del contexto/header.

**Respuesta exitosa:** HTTP `200`, transición `PENDIENTE → CANCELADA`.

```json
{
  "codigo": "200.Portal-Divisas-Configuraciones-Bitacora.200",
  "mensaje": "Operación exitosa.",
  "folio": "corr-sintetica-001",
  "resultado": {
    "idOperacion": "op-sintetica-001",
    "claveIdempotencia": "siex-campos-001",
    "estadoAuditoria": "CANCELADA",
    "estadoCambio": "CAMBIO_CANCELADO"
  }
}
```

Una repetición compatible devuelve `200` con `CANCELADA`, sin borrar la
operación ni crear un evento histórico. Cancelar una operación `CONFIRMADA`
devuelve `409`; una reserva expirada devuelve `410`.

#### 8.6.5 `GET /interno/eventos-de-auditoria/{claveIdempotencia}`

**Propósito.** Consultar el estado central para resolver un timeout o preparar
una reconciliación. La búsqueda queda limitada al consumidor autenticado del
header `x-id-consumidor`.

**Request completo:** no tiene body. Requiere los headers comunes y una
`claveIdempotencia` URL-encoded de máximo 255 caracteres.

**Respuesta exitosa:** HTTP `200` para una operación existente, incluyendo su
estado actual y el historial de transiciones resumido.

```json
{
  "codigo": "200.Portal-Divisas-Configuraciones-Bitacora.200",
  "mensaje": "Operación exitosa.",
  "folio": "corr-sintetica-002",
  "resultado": {
    "idOperacion": "op-sintetica-001",
    "claveIdempotencia": "siex-campos-001",
    "estadoAuditoria": "PENDIENTE",
    "estadoCambio": "CAMBIO_PENDIENTE",
    "fechaExpiracion": "2026-12-07T12:02:00.000Z",
    "historialTransiciones": [
      {
        "estadoAnterior": "INICIADA",
        "estadoNuevo": "PENDIENTE",
        "motivo": "RESERVA_CREADA",
        "fecha": "2026-12-07T12:00:00.000Z"
      }
    ]
  }
}
```

Si la clave no existe para el consumidor autenticado responde `404`; no se
revela si existe para otro consumidor. Una operación vencida se devuelve con
`200` y estado `EXPIRADA`, para que el consumidor pueda reconciliarla; no se
usa `410` en esta consulta de estado.

#### 8.6.6 `POST /interno/eventos-de-auditoria/reconciliacion`

**Implementación Nest actual:** recibe el resultado que el consumidor verificó
consultando su propia persistencia y la operación central. No ejecuta ni reintenta
el cambio de negocio. Se usa para registrar incertidumbre (`DESCONOCIDO`), cerrar
una operación pendiente de reconciliación o reportar una contradicción. Si el
resultado es concluyente y la transición normal sigue disponible, se prefiere
`confirmar` o `cancelar`.

**Request aceptado por el DTO Nest actual:**

```json
{
  "claveIdempotencia": "siex-campos-001",
  "resultado": "INCONSISTENTE",
  "datosVerificados": { "estadoNegocio": "NO_APLICADO" }
}
```

`claveIdempotencia` y `resultado` son obligatorios. `datosVerificados` es
opcional y sólo debe contener evidencia mínima, sin secretos ni PII innecesaria.
Para `APLICADO`, se requiere funcionalmente `datosVerificados` para confirmar
una operación pendiente, aunque el campo sea opcional en la declaración del DTO.
Los únicos resultados aceptados por runtime y contrato son `APLICADO`,
`NO_APLICADO`, `DESCONOCIDO` e `INCONSISTENTE`; los valores ingleses se
rechazan. La identidad del consumidor se deriva de `x-id-consumidor`. No se
aceptan `idOperacion`, `motivo` ni correlación en el body de este DTO.

Comportamiento implementado:

| Resultado recibido | Estado previo y efecto                                                                                                                                                 |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `APLICADO`         | Desde `PENDIENTE` o `REQUIERE_RECONCILIACION`, confirma y crea un solo evento histórico. Si ya está `CONFIRMADA`, devuelve el evento existente sin duplicarlo.         |
| `NO_APLICADO`      | Desde `PENDIENTE` o `REQUIERE_RECONCILIACION`, cancela. Si ya está `CANCELADA`, no agrega otra transición. Si ya está `CONFIRMADA`, marca `INCONSISTENTE`.             |
| `DESCONOCIDO`      | Desde `PENDIENTE` o `EXPIRADA`, transiciona a `REQUIERE_RECONCILIACION`; si ya está en ese estado, no agrega transición. No confirma ni cancela.                       |
| `INCONSISTENTE`    | Desde `REQUIERE_RECONCILIACION`, marca `INCONSISTENTE` y requiere incidente. Si ya está `INCONSISTENTE`, no agrega transición. Desde estados incompatibles se rechaza. |

Las transiciones se validan contra la máquina de estados, se persisten con
motivos en español y son append-only. `DESCONOCIDO` no es terminal; el consumidor
conserva su journal/evidencia y consulta su sistema de negocio antes de enviar
una conclusión. Nunca debe inferir `APLICADO` o `NO_APLICADO` sólo por timeout.

**Respuesta exitosa:** HTTP `200`. El mapper expone `estadoAuditoria`,
`estadoCambio`, fechas, `historialTransiciones` y, cuando existe, `idBitacora`;
la envoltura corporativa se agrega en la frontera HTTP. Los reintentos
compatibles no deben crear eventos ni transiciones duplicadas.

```json
{
  "codigo": "200.Portal-Divisas-Configuraciones-Bitacora.200",
  "mensaje": "Operación exitosa.",
  "folio": "corr-sintetica-003",
  "resultado": {
    "idOperacion": "op-sintetica-001",
    "claveIdempotencia": "siex-campos-001",
    "estadoAuditoria": "INCONSISTENTE",
    "estadoCambio": "CAMBIO_PENDIENTE",
    "requiereIncidente": true
  }
}
```

Valores fuera del enum o payload inválido responden `400`; operación inexistente
`404`; transición incompatible `409`; autorización `401/403`; y persistencia o
coordinación no disponible `503`. Para resolver el resultado de una llamada
ambigua, primero consultar por la misma `claveIdempotencia`.

Los cinco endpoints comparten el presupuesto de timeout definido en 8.6.1.
El consumidor debe conservar su evidencia local y aplicar la política de
auditoría obligatoria: si el cambio requiere auditoría y no hay confirmación
concluyente, no debe responder éxito definitivo al negocio.

## 9. Flujo funcional general

```text
1. Validar la solicitud del consumidor.
2. Generar identificadorOperacion y claveIdempotencia.
3. Solicitar `PREPARAR`; Bitácora registra la operación como `INICIADA` y
   transiciona a `PENDIENTE`.
4. Bitácora conserva el historial `INICIADA → PENDIENTE`.
5. Aplicar el cambio en la persistencia del consumidor.
6. Si no hubo cambio:
   - cancelar Bitácora;
   - cerrar como AUDITORIA_CANCELADA.
7. Si hubo cambio:
   - informar que el cambio fue aplicado;
   - solicitar `CONFIRMAR` a Bitácora.
8. Bitácora registra `PENDIENTE → CONFIRMADA` y conserva
   `CAMBIO_APLICADO` como motivo de la transición.
```

Cada consumidor debe adaptar el paso 5 a su propia entidad y persistencia.
Bitácora no debe conocer la implementación interna del cambio.

## 10. Consumidores identificados y ejemplos (En Legacy Java)

### 10.1 Catalogos

Esta sección describe el contexto y las llamadas observadas en el monolito Java.
No documenta un módulo local de Catálogos ni una integración HTTP vigente con
este microservicio.

- Alta de divisas.
- Referencias `idBitacoraAlta`.
- Acción esperada: `REGISTRAR`.
- El consumidor conserva ownership de sus catálogos.

### 10.2 Core

- Agrupación o bloqueo de clientes.
- Cambios de configuración.
- Actualización de perfiles.
- Las operaciones deben definir si los documentos anterior/actual son
  necesarios o si basta con una descripción mínima.

### 10.3 Digital

- Actualización de parametría.
- Cambios de estatus de cotizaciones.
- Puede requerir `EDITAR` y datos anterior/actual minimizados.

### 10.4 SIEX

- Alta y baja de restricciones.
- `REGISTRAR` para alta.
- `ELIMINAR` para baja.
- Cada elemento de un lote se reconcilia de forma independiente.

### 10.5 TEF

- Regiones, segmentos, sucursales, límites, spreads y spots.
- Altas, actualizaciones, cambios de estatus y cargas.
- El uso de identificadores `idBitacora*` debe revisarse por caso de uso.

### 10.6 Usuarios

- Actualizaciones de usuarios.
- Debe aplicarse minimización estricta de nombres, identificadores y
  documentos anterior/actual.

Estos ejemplos son un inventario funcional inicial. Cada consumidor debe
entregar su matriz de acciones, política de auditoría, datos mínimos,
idempotencia y errores públicos antes de habilitarse.

## 11. Timeout y expiración

La siguiente política queda propuesta para aprobación funcional, de operación y
del owner de Bitácora. Los límites son presupuestos de la operación del
consumidor; no cambian el contrato legacy de las consultas de Bitácora.

| Parámetro                        |  Valor |
| -------------------------------- | -----: |
| Conexión                         | 500 ms |
| Cada llamada remota              |    2 s |
| Operación completa               |  5–8 s |
| Reserva pendiente                |  2 min |
| Primera reconciliación           |  1 min |
| Segunda reconciliación           |  5 min |
| Última reconciliación automática | 15 min |
| Escalamiento operativo           | 30 min |

Reglas de interpretación:

- `500 ms` es el límite para establecer cada conexión saliente. `2 s` es el
  límite de cada llamada remota, incluida una consulta de estado.
- La operación completa debe declarar un presupuesto concreto dentro del rango
  `5–8 s` antes de iniciar el flujo. `8 s` es el máximo absoluto para preparar,
  aplicar, confirmar/cancelar y resolver una respuesta concluyente. El
  consumidor debe detener llamadas cuando el presupuesto restante no permita
  otra llamada completa.
- La reserva inicia al aceptar `preparar`, conserva `PENDIENTE` por `2 min` y
  fija `fechaExpiracion` al crear la operación. Los reintentos, consultas o
  errores no extienden la reserva.

Política inicial de reintentos:

- Está prohibido el retry ciego. Sólo se permiten hasta dos reintentos
  adicionales, con backoff de `250 ms` y `750 ms`, respectivamente, y siempre
  con la misma `claveIdempotencia` y la misma `huellaOperacion`.
- Sólo son elegibles una falla transitoria de conexión, `503` o timeout. Un
  `400`, `401`, `403`, `404`, conflicto de idempotencia o transición
  incompatible detiene los reintentos automáticos.
- Si una escritura pudo haber sido recibida pero no existe respuesta
  concluyente, primero se consulta el estado por consumidor y clave. No se
  repite `confirmar`, `cancelar` ni `reconciliacion` hasta comprobar que la
  transición sigue siendo compatible. Si la consulta también es inconclusa,
  se marca localmente `REQUIERE_RECONCILIACION` y no se realiza otra transición
  dentro de esa operación; el consumidor conserva el estado en su journal local
  y reporta la reconciliación central sólo mediante el endpoint explícito cuando
  el dato consultado permita hacerlo y esté dentro de su presupuesto.
- Una nueva clave de idempotencia, un nuevo intento después de expirar la
  reserva o una llamada que exceda el presupuesto requiere una reconciliación
  explícita; no es un retry.

Secuencia temporal obligatoria:

1. Ante timeout, caída o respuesta perdida, el consumidor conserva la
   evidencia local y consulta inmediatamente el estado central, dentro del
   presupuesto de la operación cuando sea posible.
2. Si el estado central es `PENDIENTE` y el cambio no fue aplicado, se solicita
   `cancelar` de forma idempotente. Si el cambio sí fue aplicado, se solicita
   `confirmar` de forma idempotente. No se confirma un cambio no efectivo.
3. Si el consumidor no puede determinar si aplicó el cambio, marca su journal
   como `REQUIERE_RECONCILIACION` y conserva ese estado hasta obtener evidencia
   concluyente. El reporte central de ese estado usa únicamente el endpoint
   explícito de reconciliación y es idempotente. La primera consulta automática
   ocurre a `1 min`, la segunda a `5 min` y la última a `15 min`.
4. Al cumplirse `2 min`, Bitácora puede pasar una reserva aún `PENDIENTE` a
   `EXPIRADA`; no borra la evidencia. Después de expirar no se permiten
   `confirmar` ni `cancelar` normales. El consumidor debe usar el flujo de
   reconciliación y comprobar el estado real del negocio.
5. Si una reconciliación concluye que el cambio fue aplicado, se confirma; si
   concluye que no fue aplicado, se cancela cuando la transición todavía sea
   válida. Si Bitácora está `CONFIRMADA` pero el cambio no existe, o existe
   cualquier otra contradicción, se marca `INCONSISTENTE` y se abre un
   incidente crítico de inmediato.
6. Si después de la última reconciliación automática a `15 min` el estado sigue
   sin ser concluyente, se mantiene `REQUIERE_RECONCILIACION` y se escala un
   incidente operativo a los `30 min`. Las operaciones con auditoría obligatoria
   no pueden responder éxito definitivo mientras permanezcan en ese estado.

Estos valores son iniciales. Deben revisarse con p95 y p99 medidos en un
ambiente corporativo representativo para cada consumidor crítico. Cualquier
cambio requiere actualizar este documento, el YAML contractual y la matriz de
pruebas antes de habilitarlo.

No se debe hacer retry ciego. Una transición puede repetirse únicamente
después de consultar el estado y confirmar que es idempotente y válida.

## 12. Reconciliación

La siguiente matriz describe el comportamiento del caso de uso Nest actual. La
reconciliación no infiere el resultado a partir de un timeout ni modifica
evidencia histórica; el consumidor compara las fuentes disponibles usando
`idConsumidor + claveIdempotencia`:

1. el estado de coordinación en Bitácora mediante la API interna autorizada;
2. el dato real de negocio en la persistencia propia del consumidor;
3. el journal local del consumidor, si existe, como evidencia adicional de la
   intención y del resultado de su operación.

La reconciliación debe ser responsabilidad del consumidor porque sólo él
conoce si su cambio de negocio se aplicó. Bitácora es dueña del estado central,
de `historialTransiciones` y de la operación idempotente; el consumidor no
accede directamente a MongoDB.

### 12.1 Matriz implementada

| `resultado` verificado                       | Estado previo en Bitácora               | Acción de Bitácora                                            | Resultado técnico             |
| -------------------------------------------- | --------------------------------------- | ------------------------------------------------------------- | ----------------------------- |
| `APLICADO`                                   | `PENDIENTE` o `REQUIERE_RECONCILIACION` | Confirma y crea un solo evento histórico                      | `CONFIRMADA`                  |
| `APLICADO`                                   | `CONFIRMADA`                            | Devuelve evento existente sin duplicarlo                      | `CONFIRMADA`                  |
| `NO_APLICADO`                                | `PENDIENTE` o `REQUIERE_RECONCILIACION` | Cancela sin crear evento histórico                            | `CANCELADA`                   |
| `NO_APLICADO`                                | `CONFIRMADA`                            | Marca contradicción e incidente                               | `INCONSISTENTE`               |
| `DESCONOCIDO`                                | `PENDIENTE` o `EXPIRADA`                | Registra incertidumbre                                        | `REQUIERE_RECONCILIACION`     |
| `DESCONOCIDO`                                | `REQUIERE_RECONCILIACION`               | Respuesta idempotente, sin transición nueva                   | `REQUIERE_RECONCILIACION`     |
| `INCONSISTENTE`                              | `REQUIERE_RECONCILIACION`               | Registra contradicción e incidente                            | `INCONSISTENTE`               |
| Cualquier otro resultado/estado incompatible | Estado incompatible                     | Rechaza la transición; requiere consulta y decisión operativa | HTTP `409` o validación `400` |

El caso “No aplicado + `CONFIRMADA`” es una contradicción. La auditoría no se
borra ni se modifica para ocultar el problema. El consumidor verifica el dato
real y reporta `NO_APLICADO`; la implementación de Bitácora transiciona la
operación a `INCONSISTENTE`. El resultado `INCONSISTENTE` se usa para pasar de
`REQUIERE_RECONCILIACION` a `INCONSISTENTE`. El consumidor conserva localmente la
evidencia verificada, con correlación de request y sin secretos, headers,
cuerpos completos ni PII innecesaria.

Reglas de decisión:

- `APLICADO` confirma desde `PENDIENTE` o `REQUIERE_RECONCILIACION`; una
  confirmación ya persistida se devuelve sin crear otro evento.
- `NO_APLICADO` cancela desde `PENDIENTE` o `REQUIERE_RECONCILIACION`. Si la
  operación ya está `CONFIRMADA`, Bitácora registra `INCONSISTENTE`; no modifica
  el evento histórico ya creado.
- `DESCONOCIDO` desde `PENDIENTE` o `EXPIRADA` transiciona a
  `REQUIERE_RECONCILIACION`. No es una decisión de negocio ni un estado
  terminal; el consumidor conserva su evidencia y vuelve a consultar.
- `INCONSISTENTE` puede marcar una operación en `REQUIERE_RECONCILIACION`.
  Estados incompatibles se rechazan y no deben resolverse mediante retry ciego.
- El consumidor debe conservar el resultado de cada consulta y la evidencia
  mínima para repetir la reconciliación con la misma clave. No se genera una
  nueva clave para resolver una discrepancia.

## 13. Seguridad y observabilidad

### 13.1 Decisiones de seguridad aprobadas

Estas reglas son el contrato de seguridad del endpoint interno y de las
consultas de Bitácora. La implementación debe conservar el comportamiento
heredado de los paquetes corporativos de seguridad; este documento no define
un IdP, issuer, audience, algoritmo, scopes ni roles nuevos.

| Control                  | Decisión                                                                                                                                                                                                 |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Autenticación            | El proxy corporativo autentica el header `token` y valida `x-id-acceso` mediante los paquetes corporativos. La autenticación ocurre antes de leer o confiar en la identidad del consumidor.              |
| Autorización             | Bitácora autoriza el consumidor técnico mediante el header confiable `x-id-consumidor` y la allowlist `LOGBOOK_ALLOWED_CONSUMERS`. No se autoriza por `idModulo`, nombre enviado en body ni `idUsuario`. |
| Headers obligatorios     | `token`, `x-id-acceso` y `x-id-consumidor`. `x-id-correlacion` es opcional; si falta, se genera un identificador correlacionable.                                                                        |
| Confianza del consumidor | El proxy debe eliminar cualquier valor entrante de `x-id-consumidor` y reinyectar el valor autenticado. El servicio no acepta `idConsumidor` desde el payload.                                           |
| Cifrado                  | El cifrado corporativo es independiente de autenticación y autorización. No se debe usar como sustituto de ninguno de esos controles.                                                                    |

El nombre histórico `consumerId` se conserva únicamente como compatibilidad
documental/runtime durante una transición aprobada. El nombre canónico para el
contrato nuevo es `x-id-consumidor`.

### 13.2 Comportamiento 401 y 403

Se conserva la distinción de los paquetes corporativos:

| Situación                                                                      | Respuesta | Regla de procesamiento                                                                             |
| ------------------------------------------------------------------------------ | --------: | -------------------------------------------------------------------------------------------------- |
| `token` ausente, inválido, expirado o rechazado                                |     `401` | No leer `x-id-consumidor`, no resolver identidad, no ejecutar el caso de uso y no consultar datos. |
| `x-id-acceso` ausente, inválido o no validable por una dependencia corporativa |     `401` | No hacer bypass ni degradar silenciosamente la autenticación.                                      |
| `x-id-consumidor` ausente, no confiable o fuera de allowlist                   |     `403` | No consultar ni modificar Bitácora; no revelar si existen eventos.                                 |
| Consumidor autenticado pero sin permiso para la operación                      |     `403` | Rechazar antes de resolver o persistir el evento.                                                  |

Ambas respuestas usan el envelope `Portal-Divisas-Configuraciones-Bitacora`, con detalles públicos
genéricos y sin causa interna, credenciales, headers ni datos del evento. Las
pruebas negativas deben comprobar también que no hubo invocaciones al caso de
uso, repositorio ni auditoría secundaria.

### 13.3 Secretos y datos prohibidos en logs

Nunca deben aparecer en logs, métricas, trazas, errores, fixtures, snapshots,
mensajes de excepción ni respuestas:

- valores de `token`, `x-id-acceso`, `x-id-consumidor` o cualquier header de
  autenticación/autorización;
- cookies, `Authorization`, API keys, JWT completos, secretos de configuración,
  contraseñas, certificados, llaves privadas, material criptográfico y URLs con
  credenciales;
- cuerpos completos, documentos BSON/JSON completos, consultas, filtros o
  respuestas de persistencia;
- PII no indispensable: nombres, apellidos, teléfonos, correos, domicilios,
  identificadores oficiales, cuentas, tarjetas, biometría, datos de clientes o
  empleados;
- valores anteriores/actuales completos cuando no sean estrictamente
  necesarios para el evento aprobado.

Sólo se permiten metadatos correlacionables y de operación derivados de
`x-id-traza`, `x-id-solicitud` e `idCorrelacion` cuando no revelen PII,
ruta/operación normalizada,
status, resultado de redacción, latencia, tamaño y códigos internos no
sensibles. Los identificadores de consumidor deben permanecer fuera de logs
por defecto; si una plataforma operativa requiere una dimensión, debe usar un
alias aprobado y no el valor recibido.

### 13.4 Clasificación de `datosAnteriores` y `datosActuales`

La revisión estática de `BitacoraServiceImpl` y de sus invocaciones en Legacy
Java muestra que estos campos son snapshots variables del objeto de negocio:
pueden ser nulos, contener sólo un lado del cambio o contener objetos de
configuración completos. No existe un esquema común que permita asumir que un
campo es seguro por pertenecer a un consumidor.

| Consumidor/capacidad observada en Java | Contenido observado                                             | Clasificación mínima                                                 | Regla para el contrato nuevo                                                                                                                       |
| -------------------------------------- | --------------------------------------------------------------- | -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Catalogos` (Java legacy)              | Identificador de divisa, límites y datos de alta                | Interno; potencialmente confidencial si incluye parametría monetaria | Enviar sólo identificadores funcionales, estado y límites estrictamente necesarios; no enviar objetos completos de catálogos.                      |
| `Core`                                 | Agrupación, bloqueos, configuraciones de cliente y parametría   | Confidencial; puede contener PII y datos de riesgo                   | No enviar listas de clientes, identificadores oficiales ni atributos de riesgo; preferir conteos, identificadores tokenizados y cambios de estado. |
| `Digital`                              | Parametría de operación, tipo de cambio, remesas y cotizaciones | Confidencial; puede contener datos financieros o de operación        | Enviar sólo la parametría modificada y valores normalizados; excluir cuentas, montos de cliente y datos de cotización no requeridos.               |
| `SIEX`                                 | Altas/bajas de campos restringidos y su configuración           | Interno/confidencial según el campo                                  | Enviar nombre técnico del campo, acción y estado; excluir valores de cliente o contenido restringido.                                              |
| `TEF`                                  | Regiones, segmentos, sucursales, límites, spreads y spots       | Confidencial de negocio; potencialmente financiero                   | Enviar identificadores de configuración, estado y parámetros aprobados; excluir cuentas, clientes, cargas completas y archivos.                    |
| `Usuarios`                             | Actualización de usuario y atributos de identidad               | Confidencial/PII                                                     | Enviar identificador técnico y campos modificados permitidos; no enviar nombres completos, credenciales, roles completos ni secretos.              |

Reglas obligatorias para ambos campos:

- `datosAnteriores` representa exclusivamente el estado relevante antes del
  cambio; `datosActuales`, exclusivamente el estado relevante después del
  cambio.
- Deben ser documentos mínimos, con allowlist de campos por consumidor y caso
  de uso. `additionalProperties: true` en OpenAPI describe compatibilidad de
  transporte, no autorización para enviar cualquier dato.
- Se deben omitir secretos, credenciales, tokens, PII no necesaria, archivos,
  binarios y documentos completos. Los valores sensibles deben eliminarse o
  tokenizarse antes de la llamada a Bitácora.
- Las claves no pueden iniciar con `$`, contener `.`, ni introducir operadores
  NoSQL. Deben aplicarse límites de profundidad, cantidad de claves, tamaño y
  longitud antes de persistir.
- En consultas de lista se conserva la conducta legacy: no devolver los
  snapshots y usar `detalle` para indicar su existencia. La consulta por ID
  sólo puede devolverlos a un consumidor autorizado y después de aplicar la
  misma política de minimización.

### 13.5 Fixtures sintéticos de uso exclusivo

Un fixture sintético es un archivo o documento de prueba creado expresamente
con valores ficticios que no representan a una persona, cuenta, operación,
token, secreto ni documento productivo. No es una copia anonimizada de
producción: la anonimización puede conservar relaciones o valores sensibles y
por ello no se acepta como fixture por defecto.

Los fixtures de este proyecto deben usar exclusivamente identificadores como
`synthetic-user-001`, `synthetic-consumer-001`, fechas de prueba, UUIDs/IDs
generados para pruebas y valores de negocio no reales. Está prohibido pegar
respuestas de producción, exportaciones MongoDB, headers reales, tokens,
credenciales, PII o snapshots reales de Java/Bruno. Las pruebas de paridad
deben comparar forma, códigos, estados y reglas con datos sintéticos; no deben
requerir cargar datos productivos al repositorio.

Cada fixture debe indicar su origen sintético, mantenerse versionado junto con
la prueba que lo usa y pasar una revisión de secretos/PII. Las pruebas de
integración deben limpiar sus colecciones temporales y nunca escribir en
`MonitoreoClientes.bitacoraPortalDivisas` productiva.

No deben registrarse:

- tokens;
- credenciales;
- llaves;
- headers sensibles;
- cuerpos completos;
- PII innecesaria;
- datos completos de negocio cuando no sean indispensables.

Métricas genéricas mínimas:

```text
auditoria_consumidor_pendiente_total
auditoria_consumidor_requiere_reconciliacion_total
auditoria_consumidor_inconsistente_total
auditoria_consumidor_expirada_total
auditoria_consumidor_timeout_total
auditoria_consumidor_antiguedad_maxima_segundos
```

Las métricas deben incluir dimensiones controladas como `servicio`,
`idModulo`, `accion` y `estado`, sin usar identificadores de usuario,
restricciones o cuerpos como etiquetas.

Las alertas deben escalar mediante el sistema corporativo de incidentes. El
correo será respaldo, no el único mecanismo.

### 13.6 Catálogo de errores, envelope y reintentos

Todas las respuestas HTTP de error usan el envelope `Portal-Divisas-Configuraciones-Bitacora`:

```json
{
  "codigo": "403.Portal-Divisas-Configuraciones-Bitacora.403",
  "mensaje": "Acceso denegado.",
  "folio": "synthetic-correlation-004",
  "info": "https://baz-developer.bancoazteca.com.mx/info#403.Portal-Divisas-Configuraciones-Bitacora.403",
  "detalles": ["CONSUMER_NOT_AUTHORIZED"]
}
```

`codigo`, `mensaje` y `folio` son obligatorios; `info`, `detalles` y
`resultado` son opcionales según la operación. El código público conserva el
patrón histórico `{status}.Portal-Divisas-Configuraciones-Bitacora.{status}`. Los valores de `detalles`,
cuando se necesiten para operación, son códigos seguros y no causas de
infraestructura, headers, credenciales ni datos del evento.

| Situación                                            |  HTTP | Código público                                    | Código interno                 | Mensaje público                                                   | ¿Reintentable?                                                | ¿Reconciliación?                           | Información registrable                                                                     |
| ---------------------------------------------------- | ----: | ------------------------------------------------- | ------------------------------ | ----------------------------------------------------------------- | ------------------------------------------------------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------- |
| Payload inválido o límite excedido                   | `400` | `400.Portal-Divisas-Configuraciones-Bitacora.400` | `VALIDATION_ERROR`             | `Solicitud inválida.`                                             | No, corregir request                                          | No                                         | Correlación, operación, status, categoría del campo, tamaño y latencia; nunca body completo |
| Credencial ausente, inválida o expirada              | `401` | `401.Portal-Divisas-Configuraciones-Bitacora.401` | `AUTHENTICATION_FAILED`        | `Credenciales no válidas.`                                        | Sólo al corregir credenciales                                 | No                                         | Correlación, operación, status y latencia; nunca token ni headers                           |
| `x-id-acceso` ausente, inválido o no validable       | `401` | `401.Portal-Divisas-Configuraciones-Bitacora.401` | `ACCESS_AUTHENTICATION_FAILED` | `Credenciales no válidas.`                                        | Condicional, con backoff si fue una indisponibilidad temporal | No                                         | Correlación, operación, dependencia abstracta, status y latencia                            |
| Consumidor ausente o no autorizado                   | `403` | `403.Portal-Divisas-Configuraciones-Bitacora.403` | `CONSUMER_NOT_AUTHORIZED`      | `Acceso denegado.`                                                | No, requiere corregir autorización                            | No                                         | Correlación, operación, status y latencia; nunca consumidor real ni allowlist               |
| Evento o recurso inexistente                         | `404` | `404.Portal-Divisas-Configuraciones-Bitacora.404` | `RESOURCE_NOT_FOUND`           | `No existe información.`                                          | No, salvo consistencia eventual documentada                   | No                                         | Correlación, operación, tipo de consulta, status y latencia                                 |
| Misma clave con datos diferentes                     | `409` | `409.Portal-Divisas-Configuraciones-Bitacora.409` | `IDEMPOTENCY_CONFLICT`         | `La clave de idempotencia ya fue utilizada con datos diferentes.` | No; detener reintentos automáticos                            | No                                         | Correlación, operación, status y huella no reversible; nunca payload                        |
| Transición incompatible con el estado existente      | `409` | `409.Portal-Divisas-Configuraciones-Bitacora.409` | `STATE_TRANSITION_CONFLICT`    | `La operación no puede cambiar desde su estado actual.`           | No hasta leer el estado                                       | Condicional si el estado no es concluyente | Correlación, operación, estado normalizado, transición y latencia                           |
| Confirmación repetida compatible                     | `200` | `200.Portal-Divisas-Configuraciones-Bitacora.200` | `IDEMPOTENT_STATE_RETURNED`    | `Operación ya confirmada.`                                        | No requiere repetir                                           | No                                         | Correlación, operación, estado y latencia                                                   |
| Bitácora no disponible antes de conocer el resultado | `503` | `503.Portal-Divisas-Configuraciones-Bitacora.503` | `AUDIT_SERVICE_UNAVAILABLE`    | `Bitácora no disponible temporalmente.`                           | Sí, con backoff, límite y la misma clave                      | No si se sabe que no hubo escritura        | Correlación, operación, dependencia abstracta, status, latencia e intento                   |
| Timeout sin respuesta concluyente                    | `503` | `503.Portal-Divisas-Configuraciones-Bitacora.503` | `AUDIT_RESULT_UNKNOWN`         | `No fue posible confirmar el resultado de la auditoría.`          | Sí, primero consultar por `claveIdempotencia`                 | Sí; persistir `REQUIERE_RECONCILIACION`    | Correlación, operación, timeout, latencia, intento y estado de reconciliación               |
| Falla interna no clasificada                         | `500` | `500.Portal-Divisas-Configuraciones-Bitacora.500` | `INTERNAL_ERROR`               | `No fue posible completar la operación.`                          | Condicional                                                   | Condicional si la escritura pudo ocurrir   | Correlación, operación, status, clase técnica sanitizada y latencia                         |

Reglas de decisión:

- Un `503` sólo se reintenta con backoff, límite de intentos y la misma
  `claveIdempotencia`; nunca se genera una clave nueva para ocultar un timeout.
- Si se pierde la respuesta después de enviar una operación, el consumidor no
  puede asumir éxito ni fallo. Debe consultar el estado por la clave y, si no
  obtiene una respuesta concluyente, persistir `REQUIERE_RECONCILIACION`.
- Una confirmación repetida con la misma huella y estado compatible devuelve el
  estado existente sin nueva escritura ni evento histórico. Una confirmación
  incompatible devuelve `409`.
- Ningún error de Bitácora autoriza omitir una auditoría obligatoria ni
  confirmar el cambio de negocio sin evidencia.

## 14. Criterios de aceptación generales

- Bitácora conserva sus endpoints y documentos históricos.
- Cada consumidor utiliza un ACL y no accede directamente a la persistencia de
  Bitácora.
- No se confirma auditoría para un cambio que no fue efectivo.
- No se devuelve éxito para una operación con auditoría obligatoria no
  confirmada.
- Las transiciones repetidas no duplican eventos.
- Un timeout termina en `REQUIERE_RECONCILIACION`, no en éxito.
- `ESTADO_DESCONOCIDO` no se persiste como estado final.
- Los estados nuevos están en español de México.
- Bitácora mantiene la colección central de coordinación y su historial de
  transiciones.
- Cada consumidor tiene reconciliador y política de auditoría; su journal local
  es opcional y no sustituye la colección central.
- El caso inconsistente conserva la evidencia y genera un incidente.
- No existen secretos ni PII real en logs, métricas, fixtures o documentos.
- La integración de cada consumidor se prueba contra Java, Bruno y el contrato
  aprobado de Bitácora antes del cutover.

## 15. Diagramas UML de interacción

Los siguientes diagramas describen el contrato general propuesto entre un
microservicio consumidor —por ejemplo `microservice-dvs-siex`— y
`microservice-dvs-logbook`. Las etiquetas de contextos como `Catalogos`,
`Core` o `TEF` son referencias al inventario del monolito Java legacy; no
representan integraciones actualmente desplegadas con este microservicio. Los
nombres de las colecciones representan ownership: el consumidor conserva sus
datos de negocio y Bitácora conserva sus eventos y su transición de auditoría.

Los diagramas utilizan Mermaid y se visualizan en editores Markdown
compatibles.

### 15.1 Casos de uso generales

```mermaid
flowchart LR
    catalogos[Catalogos - Java legacy]
    core[Core]
    digital[Digital]
    siex[SIEX]
    tef[TEF]
    usuarios[Usuarios]

    subgraph consumidor[Microservicio consumidor]
        cambio((Aplicar cambio de negocio))
        journal[(Journal local opcional)]
        reconciliar((Reconciliar resultado))
    end

    subgraph bitacora[Microservicio de Bitácora]
        preparar((Preparar auditoría))
        confirmar((Confirmar auditoría))
        cancelar((Cancelar auditoría))
        consultar((Consultar estado))
        expirar((Expirar reserva))
        alertar((Escalar incidencia))
        transiciones[(operacionesAuditoria)]
        eventos[(bitacoraPortalDivisas)]
    end

    catalogos --> cambio
    core --> cambio
    digital --> cambio
    siex --> cambio
    tef --> cambio
    usuarios --> cambio

    cambio --> preparar
    cambio --> confirmar
    cambio --> cancelar
    reconciliar --> consultar
    reconciliar --> cambio
    expirar --> transiciones
    transiciones --> alertar
    preparar --> transiciones
    confirmar --> transiciones
    cancelar --> transiciones
    confirmar --> eventos
    cambio -. evidencia local .-> journal
```

### 15.2 Componentes y ownership

```mermaid
flowchart LR
    subgraph consumidores[Microservicios consumidores]
        c1[Catalogos - Java legacy]
        c2[Core]
        c3[Digital]
        c4[SIEX]
        c5[TEF]
        c6[Usuarios]
        datos[(Persistencia propia del consumidor)]
        acl[ACL de Bitácora]
    end

    subgraph logbook[Microservicio de Bitácora]
        api[API interna de auditoría]
        coordinacion[(operacionesAuditoria)]
        historico[(bitacoraPortalDivisas)]
        alertas[Alertas y escalamiento]
    end

    c1 --> acl
    c2 --> acl
    c3 --> acl
    c4 --> acl
    c5 --> acl
    c6 --> acl
    c1 --> datos
    c2 --> datos
    c3 --> datos
    c4 --> datos
    c5 --> datos
    c6 --> datos
    acl --> api
    api --> coordinacion
    api --> historico
    coordinacion --> alertas

    datos -. "Nunca accede directamente" .-x historico
    datos -. "Nunca accede directamente" .-x coordinacion
```

### 15.3 Caso de uso: preparar, aplicar y confirmar

Este es el flujo esperado cuando el consumidor aplica un cambio efectivo.

```mermaid
sequenceDiagram
    autonumber
    participant C as Consumidor
    participant D as Datos de negocio del consumidor
    participant A as API interna de Bitácora
    participant T as operacionesAuditoria
    participant H as bitacoraPortalDivisas

    C->>C: Generar identificadorOperacion y claveIdempotencia
    C->>A: PREPARAR(idConsumidor, idCorrelacion, claveIdempotencia, descripcionAccion)
    A->>T: Crear o recuperar operación
    T-->>A: PENDIENTE
    A-->>C: Operación preparada

    C->>D: Aplicar cambio de negocio
    D-->>C: Cambio aplicado

    C->>A: CONFIRMAR(identificadorOperacion, claveIdempotencia)
    A->>T: Registrar PENDIENTE → CONFIRMADA
    A->>H: Crear evento histórico confirmado
    H-->>A: Evento persistido
    A-->>C: Auditoría confirmada
    C-->>C: Responder éxito
```

### 15.4 Caso de uso: operación sin cambio efectivo

Este flujo aplica cuando el consumidor detecta un duplicado, una entidad
inexistente o una condición que no produce una escritura efectiva.

```mermaid
sequenceDiagram
    autonumber
    participant C as Consumidor
    participant D as Datos de negocio del consumidor
    participant A as API interna de Bitácora
    participant T as operacionesAuditoria

    C->>A: PREPARAR(claveIdempotencia)
    A->>T: Crear operación PENDIENTE
    T-->>A: PENDIENTE
    A-->>C: Operación preparada

    C->>D: Intentar aplicar cambio
    D-->>C: Sin cambio efectivo

    C->>A: CANCELAR(identificadorOperacion, claveIdempotencia)
    A->>T: Registrar PENDIENTE → CANCELADA
    T-->>A: Operación cancelada
    A-->>C: Auditoría cancelada
    C-->>C: Responder resultado funcional sin auditoría final
```

### 15.5 Caso de uso: timeout y reconciliación

`ESTADO_DESCONOCIDO` es sólo una observación temporal. El consumidor debe
persistir `REQUIERE_RECONCILIACION` en su journal local si cuenta con uno y
consultar el estado central mediante Bitácora.

```mermaid
sequenceDiagram
    autonumber
    participant C as Consumidor
    participant A as API interna de Bitácora
    participant T as operacionesAuditoria
    participant D as Datos de negocio del consumidor
    participant R as Reconciliador

    C->>A: CONFIRMAR(identificadorOperacion, claveIdempotencia)
    A->>T: Actualizar operación
    A--xC: Timeout o respuesta desconocida
    C->>A: CONSULTAR(claveIdempotencia)
    A->>T: Leer estado central
    T-->>A: Estado persistido
    A-->>C: PENDIENTE, CONFIRMADA, CANCELADA o EXPIRADA
    C->>D: Verificar resultado del cambio
    alt Resultado todavía desconocido y estado PENDIENTE o EXPIRADA
        C->>A: RECONCILIAR(claveIdempotencia, DESCONOCIDO)
        A->>T: Transicionar a REQUIERE_RECONCILIACION
    end
    C->>C: Registrar evidencia local si existe
    C-->>C: Responder 503 sin éxito

    R->>A: CONSULTAR(claveIdempotencia)
    A->>T: Leer estado central
    T-->>A: Estado de Bitácora
    A-->>R: PENDIENTE, CONFIRMADA, CANCELADA o EXPIRADA
    R->>D: Consultar si el cambio de negocio existe

    alt Cambio aplicado y Bitácora PENDIENTE
        R->>A: CONFIRMAR de forma idempotente
        A->>T: PENDIENTE → CONFIRMADA
    else Cambio no aplicado y Bitácora PENDIENTE
        R->>A: CANCELAR de forma idempotente
        A->>T: PENDIENTE → CANCELADA
    else Bitácora CONFIRMADA y cambio no aplicado
        R->>A: RECONCILIAR(claveIdempotencia, NO_APLICADO)
        A->>T: CONFIRMADA → INCONSISTENTE
        R->>R: Abrir incidente crítico
    end
```

### 15.6 Caso de uso: expiración de una reserva

La expiración aplica a una reserva que no inició el cambio de negocio dentro
del tiempo permitido. No equivale a borrar el registro.

```mermaid
sequenceDiagram
    autonumber
    participant P as Proceso operativo de Bitácora
    participant T as operacionesAuditoria
    participant A as API interna de Bitácora
    participant C as Consumidor

    P->>T: Buscar operaciones PENDIENTE vencidas
    T-->>P: Operación con fechaExpiracion cumplida
    P->>T: Registrar PENDIENTE → EXPIRADA
    T-->>P: Transición persistida
    P->>A: Generar métrica de expiración
    A-->>C: Estado EXPIRADA en consulta posterior
    P->>P: Escalar si supera la antigüedad operativa
```

### 15.7 Caso de uso: inconsistencia crítica

Este caso ocurre cuando Bitácora está `CONFIRMADA`, pero el consumidor
demuestra que el cambio de negocio no fue aplicado. La auditoría histórica no
se borra ni se modifica para ocultar la contradicción.

```mermaid
sequenceDiagram
    autonumber
    participant R as Reconciliador del consumidor
    participant A as API interna de Bitácora
    participant T as operacionesAuditoria
    participant D as Datos de negocio del consumidor
    participant O as Sistema corporativo de incidentes

    R->>A: CONSULTAR(claveIdempotencia)
    A->>T: Leer estado
    T-->>A: CONFIRMADA
    A-->>R: Auditoría confirmada

    R->>D: Verificar cambio real
    D-->>R: Cambio no aplicado
    R->>A: RECONCILIAR(claveIdempotencia, NO_APLICADO)
    A->>T: CONFIRMADA → INCONSISTENTE
    R->>R: Marcar INCONSISTENTE en su operación
    R->>O: Abrir incidente crítico con idCorrelacion
    R-->>R: Conservar auditoría histórica sin modificarla
```

La resolución posterior requiere una decisión operativa explícita: aplicar el
cambio faltante, registrar una acción correctiva o mantener el caso en
investigación. Ninguna opción debe ejecutarse silenciosamente.

### 15.8 Máquina de estados de la coordinación central

```mermaid
stateDiagram-v2
    [*] --> INICIADA
    INICIADA --> PENDIENTE: preparar aceptado
    PENDIENTE --> CONFIRMADA: cambio aplicado y confirmar
    PENDIENTE --> CANCELADA: sin cambio efectivo y cancelar
    PENDIENTE --> EXPIRADA: fecha de expiración cumplida
    CONFIRMADA --> CONFIRMADA: confirmar repetido
    CANCELADA --> CANCELADA: cancelar repetido
    PENDIENTE --> REQUIERE_RECONCILIACION: resultado DESCONOCIDO
    EXPIRADA --> REQUIERE_RECONCILIACION: resultado DESCONOCIDO
    REQUIERE_RECONCILIACION --> REQUIERE_RECONCILIACION: DESCONOCIDO repetido
    REQUIERE_RECONCILIACION --> CONFIRMADA: APLICADO
    REQUIERE_RECONCILIACION --> CANCELADA: NO_APLICADO
    REQUIERE_RECONCILIACION --> INCONSISTENTE: INCONSISTENTE
    CONFIRMADA --> INCONSISTENTE: NO_APLICADO verificado
    INCONSISTENTE --> [*]: incidente y corrección aprobada
    CONFIRMADA --> [*]
    CANCELADA --> [*]
    EXPIRADA --> [*]
```

### 15.9 Casos de uso y respuestas esperadas

| Caso de uso               | Responsable principal | Resultado esperado                                       |
| ------------------------- | --------------------- | -------------------------------------------------------- |
| Preparar auditoría        | Bitácora              | Operación central `PENDIENTE` e idempotente.             |
| Aplicar cambio de negocio | Consumidor            | Cambio en la persistencia propia o resultado sin cambio. |
| Confirmar auditoría       | Consumidor y Bitácora | `PENDIENTE → CONFIRMADA` y evento histórico final.       |
| Cancelar auditoría        | Consumidor y Bitácora | `PENDIENTE → CANCELADA` sin evento final.                |
| Consultar estado          | Consumidor autorizado | Estado central sin acceso directo a MongoDB.             |
| Expirar reserva           | Bitácora              | `PENDIENTE → EXPIRADA` sin borrar evidencia.             |
| Reconciliar               | Consumidor            | Resolución idempotente o `INCONSISTENTE`.                |
| Escalar inconsistencia    | Consumidor/Operación  | Incidente correlacionable sin secretos ni PII.           |

## 16. Estrategia de pruebas de contrato

La implementación de pruebas debe separar el contrato vigente de lectura y la
coordinación TO-BE. Las pruebas del endpoint actual deben compararse contra
Java y Bruno; los endpoints internos nuevos no tienen equivalente en Java
legacy, por lo que se validan contra este documento, el OpenAPI y sus oráculos
de estado. No se permite usar una comparación sintética para declarar paridad
legacy.

### 16.1 Capas y responsables

| Capa                        | Alcance                                                           | Datos y dependencias                                         | Criterio                                                                 |
| --------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------ |
| Contrato local de Bitácora  | Requests, responses, envelope, estados, idempotencia y errores    | Repositorio en memoria, reloj controlado y datos sintéticos  | Determinista, repetible y sin red externa                                |
| Integración de persistencia | Unicidad, concurrencia, expiración lógica e historial append-only | MongoDB/DocumentDB de prueba y colección temporal            | Nunca usa `MonitoreoClientes.bitacoraPortalDivisas` productiva           |
| Adaptador de SIEX           | Aplicar cambio, consultar dato propio, journal y reconciliar      | Doble de datos de negocio y journal sintético del consumidor | La decisión se toma con las tres fuentes definidas                       |
| Compatibilidad legacy       | `POST /api/bitacora` y `GET /api/bitacora/:idBitacora`            | Java levantado, Bruno y fixtures sintéticos compatibles      | Comparar status, envelope, resultado permitido, filtros, orden y errores |
| Seguridad y observabilidad  | 401/403, autorización, redacción y correlación                    | Headers sintéticos no sensibles y logger de captura          | Nunca persiste ni publica secretos, headers reales o PII                 |

La suite de Bitácora debe vivir en el repositorio de este servicio. La suite
del consumidor debe vivir en el repositorio de SIEX y reutilizar los mismos
casos, identificadores sintéticos y oráculos, sin compartir credenciales ni
copiar datos de producción. Las pruebas de paridad y Bruno se ejecutan desde
el harness existente o su sucesor aprobado; las variables de entorno sólo
referencian endpoints y credenciales temporales fuera del repositorio.

### 16.2 Matriz mínima de escenarios

| ID    | Escenario                            | Preparación                                                     | Resultado/oráculo obligatorio                                                                                      |
| ----- | ------------------------------------ | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| CT-01 | Preparación nueva                    | Clave y huella nuevas                                           | `201`, operación `PENDIENTE`, una transición `INICIADA → PENDIENTE`                                                |
| CT-02 | Preparación repetida                 | Misma clave y misma huella                                      | Estado existente, sin segunda operación ni transición duplicada                                                    |
| CT-03 | Confirmación repetida                | Confirmar dos veces una operación aplicada                      | Primera confirmación crea un evento; segunda devuelve estado existente sin nueva escritura                         |
| CT-04 | Cancelación                          | Operación `PENDIENTE` sin cambio                                | `CANCELADA`, sin evento histórico final                                                                            |
| CT-05 | Cancelación posterior a confirmación | Cancelar una operación `CONFIRMADA`                             | `409`, sin modificar estado ni evento histórico                                                                    |
| CT-06 | Expiración                           | Reloj avanza más allá de `fechaExpiracion`                      | `PENDIENTE → EXPIRADA`, conserva operación e historial, sin TTL destructivo                                        |
| CT-07 | Consulta por idempotencia            | Consultar con consumidor y clave autorizados                    | Devuelve únicamente la operación del consumidor y su estado persistido                                             |
| CT-08 | Consumidor no autorizado             | Allowlist sin el consumidor solicitado                          | `403`, sin consulta, transición, escritura ni revelación de existencia                                             |
| CT-09 | Payload inválido                     | Campos faltantes, extra, límites excedidos y formatos inválidos | `400`, envelope corporativo y cero escrituras                                                                      |
| CT-10 | Duplicidad/concurrencia              | Dos requests simultáneos con la misma clave                     | Una sola escritura; la otra respuesta es idempotente o conflicto según la huella                                   |
| CT-11 | Timeout                              | Adaptador remoto no responde o pierde respuesta                 | No éxito; consulta por clave, misma idempotencia y `REQUIERE_RECONCILIACION` si persiste la incertidumbre          |
| CT-12 | Reconciliación                       | Ejecutar las cinco combinaciones de la sección 12.1             | Acción exacta de cancelar, confirmar, cerrar, marcar inconsistencia o mantener pendiente                           |
| CT-13 | Compatibilidad endpoint actual       | Repetir requests Bruno contra Java y Nest                       | Paridad de status, envelope, casing, filtros, orden, errores y campos permitidos; diferencias aprobadas explícitas |
| CT-14 | Ausencia de secretos en logs         | Provocar 401/403/400/500/503 con valores sintéticos marcados    | No aparecen tokens, credenciales, headers, bodies completos, PII ni stack traces; sólo metadatos correlacionables  |

### 16.3 Comparación contra Java y Bruno

Para cada escenario legacy se debe conservar un registro de ejecución con
`scenarioId`, servicio, ruta, status, código público, forma del envelope,
resultado normalizado, latencia, correlación y diferencias clasificadas. No se
deben conservar requests completos, responses completos, tokens ni headers
reales.

La normalización sólo puede ignorar campos documentados como no deterministas,
por ejemplo `folio`, timestamps o identificadores generados, y nunca puede
ignorar casing, status, códigos, filtros, orden, cantidad de resultados o
campos funcionales. La diferencia de correlación Java/Nest sólo se acepta si
permanece registrada como excepción aprobada; cualquier divergencia nueva
bloquea el gate.

La colección Bruno es evidencia de entrada y salida legacy, no una autorización
para ejecutar escrituras nuevas. Las pruebas TO-BE de preparación, confirmación,
cancelación, expiración y reconciliación se ejecutan contra Bitácora y SIEX con
datos sintéticos; se reportan como contrato nuevo y no como paridad Java.

### 16.4 Inyección determinista y limpieza

- El timeout se prueba con un adaptador falso que controla conexión, latencia,
  pérdida de respuesta y recuperación; no se depende de una falla aleatoria de
  red.
- La expiración se prueba con reloj inyectable. No se espera en tiempo real ni
  se aplica TTL a la colección de evidencia.
- La duplicidad usa barrera de concurrencia para comprobar el índice único y
  que no se creen eventos o transiciones duplicados.
- Cada caso crea claves, consumidores, usuarios y módulos sintéticos; al
  terminar elimina o abandona sólo la colección temporal de pruebas. El
  cleanup debe ser seguro ante fallo y no puede apuntar a bases productivas.
- La captura de logs usa un sink de prueba y aserciones negativas sobre
  secretos/PII. Los fixtures deben contener marcadores sintéticos, nunca
  credenciales con formato real ni headers reales.

### 16.5 Gates de ejecución y aceptación

1. `pnpm test` debe pasar las pruebas unitarias, seguridad, errores, redacción,
   dominio y contrato local.
2. La suite de persistencia se ejecuta con `pnpm test:integration:mongo` sólo
   cuando exista MongoDB de prueba y una URI explícita de entorno; su colección
   es temporal.
3. `pnpm test:parity:logbook` se ejecuta con Java y Nest levantados, variables
   `JAVA_BASE_URL` y `NEST_BASE_URL`, y credenciales temporales gestionadas
   fuera del repositorio.
4. Bruno se ejecuta con la ruta externa configurada por cada desarrollador; si
   no se encuentra la colección, el resultado es `blocked-by-fixture`, no una
   aprobación implícita.
5. El gate de contrato falla ante duplicidad, bypass de autorización, secreto
   en logs, divergencia no clasificada o escritura fuera del alcance.
6. Antes de shadow/cutover deben estar adjuntos los reportes sintéticos,
   integración, paridad Java/Bruno, reconciliación y redacción; ningún reporte
   autoriza por sí mismo dual-write, backfill o cambio de ownership.
