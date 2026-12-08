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

Toda solicitud elegible debe conservar `x-id-correlacion`/`x-request-id`,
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
`x-id-correlacion`/`x-request-id` y Java legacy no los devuelve. El harness la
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

## 7.3 Cutover y rollback

El cutover debe ejecutarse gradualmente sobre lecturas, conservar el routing
Java como fallback y habilitar escrituras de auditoría solo después de una
decisión explícita de ownership. El rollback debe consistir únicamente en
volver routing/configuración a Java; no debe borrar datos ni deshabilitar la
correlación.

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
