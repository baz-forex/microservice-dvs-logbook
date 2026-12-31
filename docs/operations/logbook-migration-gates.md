# Gates operativos de migración de Logbook

**Estado de estrategia:** **APROBADA** el 10/12/2026 por autorización explícita
del solicitante. Este documento conserva los controles técnicos necesarios para
la habilitación operativa, shadow, cutover y rollback.

## Alcance y evidencia

Este documento define los controles para coexistir con Java y operar el
bounded context `logbook`. Las menciones a Catálogos se refieren exclusivamente
al servicio externo y al contexto del monolito Java legacy; no describen un
módulo local, una integración actual de este microservicio ni un cutover local.
No contiene tokens, credenciales, PII ni el contenido de comunicaciones
corporativas.

- Java legacy: `http://localhost:8080/ApiPortalDivisas`.
- Nest Logbook: `http://localhost:5051/portal-divisas/configuraciones/bitacora/v1`.
- La compatibilidad MongoDB/DocumentDB se asume aprobada conforme a la
  autorización corporativa de AWS Cloud declarada por el solicitante.
- Las aprobaciones funcional, de arquitectura, seguridad y datos se declaran
  otorgadas por correo corporativo; el correo no se copia al repositorio.
- La prueba local de persistencia usa una colección temporal sintética y la
  elimina al terminar.

## 7.1 Matriz de elegibilidad para shadow

| Flujo | Elegible | Regla de seguridad y ownership |
|---|---|---|
| `POST /api/bitacora` de consulta | Sí, solo lectura | Comparar respuestas sin duplicar escrituras ni cambiar owner |
| `GET /api/bitacora/:idBitacora` | Sí, solo lectura | Comparar respuestas sin leer colecciones ajenas |
| `POST /interno/eventos-de-auditoria` | No por defecto | Requiere autorización separada; no se permite dual-write |
| Servicio externo de Catálogos (contexto Java legacy) | No | Fuera del runtime y del shadow de este microservicio |

Toda solicitud elegible debe conservar `x-id-correlacion`,
operación, ruta, status y latencia. Los cuerpos, credenciales, headers
sensibles y PII no se copian al dashboard. Una divergencia de status, envelope,
orden, correlación, error, duplicidad o PII detiene el avance, salvo una
excepción explícitamente clasificada, aprobada y conservada como evidencia.

## 7.2 Evidencia y dashboard

El dashboard de la ventana de shadow/cutover debe conservar únicamente
metadatos correlacionables:

- volumen por ruta, consumidor autorizado y resultado;
- `401`, `403`, `4xx`, `5xx`, `503` y errores de dependencia;
- latencia p50/p95/p99 por servicio y diferencia Java/Nest;
- diferencias de envelope, resultado, ordenamiento, filtros y correlación;
- duplicados, escrituras no autorizadas y cambios de ownership;
- cobertura de escenarios, disponibilidad y resultado de redacción PII.

La paridad local autenticada ejecutada el 2 de diciembre de 2026 alcanzó ambos
servicios usando un JWT temporal emitido por el endpoint local de Java y
credenciales temporales del entorno de Nest, sin registrar sus valores. En los
escenarios sintéticos sin resultados, ambos servicios respondieron `404` con
envelope equivalente después de normalizar campos variables. La evidencia no
demuestra todavía cobertura de resultados no vacíos porque Java legacy usaba un
`timestamp` como identificador primario, mientras que NestJS usa un `ObjectId`
autogenerado; por ese cambio no existe un registro compartido local autorizado
para comparar resultados, ordenamiento y filtros.

El servicio Nest recibe solicitudes directas y no implementa un gateway local.
La correlación canónica se devuelve sólo como `x-id-correlacion`; si falta en
la solicitud, el servicio la genera. La ausencia del header en Java legacy se
clasifica como diferencia de contrato y no autoriza agregar aliases al runtime.

### Decisiones aprobadas por el solicitante

- **Correlación:** NestJS emite únicamente `x-id-correlacion`, aunque Java
  legacy no lo emita. Esta capacidad se administra en la migración y no existía
  en el owner anterior.
- **Identificadores y datos:** se acepta avanzar sin registros compartidos para
  la comparación de resultados no vacíos, porque Java legacy usaba timestamps
  como PK y NestJS usa `ObjectId` autogenerado. No se autoriza convertir,
  backfillear ni mezclar documentos por inferencia.

### 7.2.1 Estrategia de pruebas de contrato

Antes de habilitar shadow o cutover debe ejecutarse la matriz CT-01 a CT-14 de
`docs/siex-bitacora-audit-technical-functional-spec.md` y su representación
`x-contract-test-strategy` en el OpenAPI. Las pruebas locales usan datos
sintéticos, reloj controlado, inyección determinista de timeout y colecciones
temporales; las pruebas del endpoint actual se comparan contra Java y Bruno.
Los endpoints internos nuevos se validan contra sus oráculos TO-BE y no se
declaran paridad Java porque no existen en el servicio legacy.

Por decisión explícita del solicitante, la verificación del tercer flujo legacy
se descarta para este cambio: se consume internamente mediante un servicio y no
existe endpoint HTTP legacy equivalente en Java/Bruno. Esta excepción no
constituye evidencia de paridad ni autoriza cutover; queda registrada como
`parity-waived-by-scope`. La paridad ejecutable de la consulta
`POST /api/bitacora` sí fue realizada y sus diferencias autorizadas quedaron
clasificadas en la evidencia siguiente.

El reporte de contrato debe conservar sólo `scenarioId`, servicio, ruta,
status, código, resultado normalizado, latencia, correlación y diferencias
clasificadas. El gate falla ante duplicidad, bypass de autorización, secreto o
PII en logs, divergencia no aprobada, acceso a colección productiva o escritura
fuera del alcance. La ausencia de la colección Bruno se reporta como
`blocked-by-fixture`, nunca como aprobación.

El intento de paridad ejecutado el 8 de diciembre de 2026 con las URLs locales
configuradas autenticó ambos servicios. Java y Nest respondieron `404` para la
consulta sintética sin resultados, sin diferencia de status ni de resultado.
La evidencia no registra tokens, `idAcceso` ni headers sensibles. Las
diferencias `correlation-presence` (Java no devuelve headers de correlación y
Nest sí) y `logbook-envelope` (prefijo/códigos y `detalle`/`detalles` del
envelope) fueron aceptadas explícitamente como diferencias de migración; no
quedaron diferencias bloqueantes en el harness.

Las dos solicitudes legacy disponibles en la colección Bruno se ejecutaron con
el environment `LEGACY DEVELOPMENT` y renovación local del token.
`OBTENER BITÁCORA POR ID` respondió `200` con envelope Java válido;
`OBTENER BITÁCORA POR FECHA` respondió `500` con envelope Java válido por la
omisión de `idUsuario` y el `NullPointerException` conocido en
`BitacoraDao.find()`. Ambas solicitudes autenticaron correctamente y no
devolvieron headers de correlación. El `500` se clasifica como excepción
aprobada por el solicitante el 31 de diciembre de 2026: Java Legacy es
inmodificable dentro del alcance de este cambio, por lo que no bloquea el gate
de coordinación; se conserva como riesgo operativo y no se registra el cuerpo,
token ni headers sensibles.

### 7.2.2 Preflight local de índices canónicos

El preflight de sólo lectura ejecutado el 8 de diciembre de 2026 mediante
`mongodb-local` contra `mongodb://127.0.0.1:27019` confirmó la base
`MonitoreoClientes`. La colección histórica `bitacoraPortalDivisas` existe y
contiene 37 documentos. La colección de coordinación
`operacionesAuditoria` no existe en este entorno.

En `bitacoraPortalDivisas` se observaron los índices `_id_`,
`ux_bitacora_consumer_idempotency` y
`ux_bitacora_id_consumidor_idempotency`. No hay documentos con ambos campos
canónicos `idConsumidor` y `claveIdempotencia`; hay 2 documentos con
`claveIdempotencia` sin `idConsumidor`, y no se observaron grupos duplicados
canónicos. Los campos históricos `consumerId` y `correlationId` aparecen en
documentos legacy, pero no se transforman.

No se realizaron inserciones, actualizaciones, backfill, creación/eliminación
de índices ni transformación de documentos.

Resultado: **base histórica disponible; preflight de coordinación bloqueado por
ausencia de la colección objetivo**. El despliegue debe detenerse hasta crear
`operacionesAuditoria` y validar, mediante el paso aprobado de infraestructura,
el índice único `ux_operacionesAuditoria_idConsumidor_claveIdempotencia`. No se
crean recursos automáticamente.

### 7.2.3 Preflight de coordinación transaccional

La coordinación TO-BE utiliza la base `MonitoreoClientes` y la colección
`operacionesAuditoria`, separada de la colección histórica
`bitacoraPortalDivisas`. La configuración documentada es:

```dotenv
LOGBOOK_DB=MonitoreoClientes
LOGBOOK_COLLECTION=bitacoraPortalDivisas
LOGBOOK_COORDINATION_COLLECTION=operacionesAuditoria
```

El preflight debe comprobar, en un ambiente sintético o temporal:

1. que la colección de coordinación pertenece a la base esperada y está
   separada de la colección histórica;
2. que existe o puede crearse, con aprobación del owner de datos, el índice
   único `ux_operacionesAuditoria_idConsumidor_claveIdempotencia`;
3. que la expiración usa transición lógica y no TTL sobre
   `fechaExpiracion`;
4. que `estadoAuditoria`, `estadoCambio` e `historialTransiciones` sólo se
   escriben en `operacionesAuditoria`;
5. que la confirmación concurrente produce un solo documento de coordinación,
   un solo evento histórico y el mismo `idBitacora` en repeticiones compatibles.

El preflight inicial confirmó la base y la colección histórica, pero no
encontró la colección de coordinación. Con autorización explícita del
solicitante, el 8 de diciembre de 2026 se creó únicamente en MongoDB local
(`127.0.0.1:27019`) la colección `operacionesAuditoria` y se creó el índice
`ux_operacionesAuditoria_idConsumidor_claveIdempotencia` sobre
`{ idConsumidor: 1, claveIdempotencia: 1 }` con `unique: true`. La verificación
final mostró sólo `_id_` y ese índice único; la colección contiene cero
documentos.

No se crearon validadores, índices TTL, documentos sintéticos, backfill ni
dual-write. Este aprovisionamiento local no autoriza producción ni habilita el
feature gate; el owner debe repetirlo o promoverlo mediante el mecanismo
aprobado de infraestructura en el entorno objetivo.

## 7.3 Cutover y rollback

El cutover debe ejecutarse gradualmente sobre lecturas, conservar el routing
Java como fallback operativo y habilitar escrituras de auditoría solo después de
una decisión explícita de ownership. El rollback debe consistir únicamente en
volver routing/configuración a Java; no debe borrar datos ni deshabilitar la
correlación.

El rollback de código puede regresar a la versión anterior sin transformar
documentos. El índice legacy no se elimina automáticamente: queda conservado
hasta una aprobación explícita del gate de infraestructura. Si el índice
canónico no puede crearse o presenta conflictos, se detiene el despliegue y se
mantiene la versión anterior; no se ejecuta backfill ni dual-write.

Estado actual del cutover de Logbook: **no ejecutado**. El servicio externo de
Catálogos queda fuera de este gate; no se planea aquí limpieza ni cutover local
de ese servicio.

## 7.4 Aprobaciones

El solicitante declara aprobación explícita de la estrategia de seguridad,
owner de datos, consumidores, operación y cutover/rollback el 10/12/2026. La
referencia se conserva como aprobación del solicitante en la sesión de
implementación, sin copiar nombres, correos ni contenido de comunicaciones
corporativas.

La aprobación no sustituye la evidencia técnica de un preflight exitoso,
rollback probado u ownership reconciliado. La paridad del tercer flujo queda
exceptuada por alcance (`parity-waived-by-scope`); el preflight de coordinación
permanece bloqueado por ausencia de `operacionesAuditoria`.

## Criterio de cierre

El cutover de Logbook solo puede iniciar cuando:

1. la paridad autenticada no tenga divergencias no clasificadas ni excepciones
   sin aprobación;
2. la matriz de pruebas de contrato esté completa y no tenga fallas de
   seguridad, redacción, duplicidad o reconciliación;
3. el shadow y cutover cumplan los umbrales aprobados;
4. el rollback se haya probado por routing/configuración;
5. no existan consumidores ni referencias activas de Logbook pendientes;
6. las aprobaciones y la ventana de rollback estén registradas.

El servicio de Catálogos permanece fuera del alcance: su exclusión no representa
el retiro ni un cambio de cutover de su servicio propietario.

## 7.5 Operación de coordinación de auditoría

La coordinación permanece apagada mientras `LOGBOOK_COORDINATION_ENABLED` no
sea `true` y no estén registrados todos los gates
`security,data,persistence,idempotency,rollback,cutover` en
`LOGBOOK_COORDINATION_GATES`. La configuración usa exclusivamente:

```dotenv
LOGBOOK_DB=MonitoreoClientes
LOGBOOK_COLLECTION=bitacoraPortalDivisas
LOGBOOK_COORDINATION_COLLECTION=operacionesAuditoria
```

Las políticas contractuales son:

| Política | Regla operativa |
|---|---|
| `AUDITORIA_OBLIGATORIA` | Un timeout, `503` o `REQUIERE_RECONCILIACION` bloquea el éxito definitivo; se consulta la clave antes de reconciliar. |
| `AUDITORIA_DEGRADABLE` | Puede continuar sólo con alerta, trazabilidad y aprobación del owner; nunca omite autenticación o autorización. |
| `SIN_AUDITORIA` | Sólo procede con aprobación explícita y documentada; no es el valor predeterminado. |

Los límites de operación son conexión de `500 ms`, llamada de `2 s`, máximo
de `8 s` por operación y dos reintentos adicionales únicamente para fallas
elegibles, con backoff de `250 ms` y `750 ms`. La reconciliación se intenta a
`1`, `5` y `15` minutos y escala a `30` minutos. Una reserva expirada se
conserva; no se usa TTL ni se elimina evidencia.

El incidente `AUDIT_OPERATION_INCONSISTENT` requiere escalamiento al owner de
Bitácora y al owner del consumidor. El rollback sólo deshabilita el feature
gate o regresa el routing aprobado; no borra, transforma ni reescribe
`operacionesAuditoria` o `bitacoraPortalDivisas`.

La coordinación es una API nueva que no existe en Java legacy ni en sus
fixtures Bruno; su contrato se valida contra OpenSpec y la implementación Nest,
sin bloquear su evolución por una comparación legacy inexistente. Sus estados
y motivos persistidos usan exclusivamente estos valores:

| Campo | Valores canónicos |
|---|---|
| `estadoAuditoria` | `INICIADA`, `PENDIENTE`, `CONFIRMADA`, `CANCELADA`, `EXPIRADA`, `REQUIERE_RECONCILIACION`, `INCONSISTENTE` |
| `estadoCambio` | `CAMBIO_PENDIENTE`, `CAMBIO_CONFIRMADO`, `CAMBIO_CANCELADO` |
| `historialTransiciones.motivo` | `RESERVA_CREADA`, `CAMBIO_APLICADO`, `CAMBIO_NO_APLICADO`, `DUPLICADO_SIN_CAMBIO`, `VALIDACION_NEGOCIO`, `RESERVA_EXPIRADA`, `RESULTADO_DESCONOCIDO`, `RESULTADO_INCONSISTENTE` |
