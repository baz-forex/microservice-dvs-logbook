# Gates operativos de migración de Logbook

## Alcance y evidencia

Este documento define los controles para coexistir con Java y operar el
bounded context `logbook`. La copia local de `catalogs` es únicamente referencia
de implementación y no tiene cutover propio. No contiene tokens, credenciales, PII ni el
contenido de comunicaciones corporativas.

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
| Copia local de `catalogs` | No | No es una capability runtime ni participa en shadow |

Toda solicitud elegible debe conservar `x-id-correlacion`/`x-id-solicitud`,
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

Se identificó una divergencia de correlación: Nest devuelve
`x-id-correlacion`/`x-id-solicitud` y Java legacy no los devuelve. El harness la
reporta como `correlation-presence` y conserva la diferencia cruda. El
solicitante aprobó explícitamente administrarla como diferencia legacy de la
migración NestJS; cuando se usa
`PARITY_APPROVED_DIFFERENCES=correlation-presence`, se muestra como
`acceptedDifferences` y no como divergencia bloqueante. La aceptación no
sustituye la evidencia de shadow, cutover ni rollback.

### Decisiones aprobadas por el solicitante

- **Correlación:** se acepta que NestJS emita los headers de correlación aunque
  Java legacy no los emita, porque esta capacidad se administra en la
  migración y no existía en el owner anterior.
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

El reporte de contrato debe conservar sólo `scenarioId`, servicio, ruta,
status, código, resultado normalizado, latencia, correlación y diferencias
clasificadas. El gate falla ante duplicidad, bypass de autorización, secreto o
PII en logs, divergencia no aprobada, acceso a colección productiva o escritura
fuera del alcance. La ausencia de la colección Bruno se reporta como
`blocked-by-fixture`, nunca como aprobación.

### 7.2.2 Preflight local de índices canónicos

El preflight de sólo lectura ejecutado el 8 de diciembre de 2026 contra
MongoDB local confirmó que existen la base `MonitoreoClientes` y la colección
`bitacoraPortalDivisas`. La colección contiene 37 documentos: ninguno tiene
`idConsumidor` o `idCorrelacion`; se observaron 2 documentos con `consumerId` y
4 con `correlationId`, considerados evidencia legacy. Los índices actuales son
`_id_` y `ux_bitacora_consumer_idempotency` sobre
`{ consumerId: 1, claveIdempotencia: 1 }`; el índice canónico aún no existe.

No se realizaron inserciones, actualizaciones, backfill, creación/eliminación
de índices ni transformación de documentos. La ausencia de documentos
canónicos implica que no se observaron conflictos de unicidad para el índice
canónico en esta inspección local, pero no sustituye la creación controlada ni
la validación del entorno objetivo.

Resultado: **MongoDB local disponible; gate de índice canónico pendiente**. El
índice `{ idConsumidor: 1, claveIdempotencia: 1 }` con filtro parcial canónico
debe crearse mediante el paso aprobado de infraestructura y validarse en el
entorno objetivo antes del cutover. El índice legacy permanece intacto hasta
la decisión explícita del gate de infraestructura.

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

El preflight actual documentado confirma únicamente la existencia y lectura de
la colección histórica. No autoriza crear `operacionesAuditoria`, índices,
validadores o documentos en un ambiente productivo. La ausencia de evidencia
de la colección de coordinación mantiene bloqueado el gate hasta ejecutar una
verificación aprobada, sin modificar datos.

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

Estado actual del cutover de Logbook: **no ejecutado**. La limpieza de la copia
local de `catalogs` es independiente de este gate y se verifica mediante
compilación, pruebas y búsqueda de referencias runtime.

## 7.4 Aprobaciones

El solicitante declara aprobaciones de los equipos funcional, arquitectura,
seguridad y datos mediante correo corporativo. Esta declaración no sustituye
la evidencia técnica de cutover estable, rollback probado, ownership
reconciliado y paridad autenticada; esos controles siguen siendo obligatorios
antes del retiro.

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

La eliminación de la copia local de `catalogs` no requiere cutover de Catálogos:
solo requiere demostrar que no existen dependencias runtime locales y que
Logbook funciona de forma independiente.
