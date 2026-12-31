# Design

## Context

El módulo `logbook` actualmente expone consultas legacy y un registro simple
respaldado por `MonitoreoClientes.bitacoraPortalDivisas`. Sus capas ya separan
controller, casos de uso, dominio, puertos y adaptadores de persistencia, pero
no existe un agregado que represente una operación pendiente ni una colección
para su historial de transiciones.

La coordinación debe convivir con el cambio de identificadores canónicos en
curso y con la especificación de SIEX. El consumidor conserva el ownership de
su dato de negocio; Bitácora es dueña de la operación de auditoría, del evento
histórico y de la evidencia de coordinación. No se autoriza acceso directo a
las colecciones centrales ni una transacción distribuida entre microservicios.

## Goals / Non-Goals

**Goals:**

- Modelar una operación de coordinación como agregado de dominio inmutable
  fuera de NestJS, MongoDB, DocumentDB y HTTP.
- Exponer cinco rutas internas con DTOs estrictos, respuestas idempotentes y
  envelope compatible.
- Persistir la coordinación separada del evento histórico, con unicidad por
  consumidor/clave, huella canónica, expiración lógica e historial append-only.
- Garantizar que una confirmación o reconciliación aplicada produzca como
  máximo un evento histórico y que las repeticiones devuelvan el estado
  existente.
- Reutilizar la autenticación corporativa, allowlist, correlación y redacción
  ya existentes sin alterar el contrato de identidad corporativa.
- Mantener apagada la superficie nueva hasta que los gates de datos, seguridad,
  pruebas, rollback y cutover estén aprobados.

**Non-Goals:**

- No implementar cambios de negocio en SIEX ni un cliente HTTP dentro de este
  repositorio para todos los consumidores.
- No cambiar las rutas, envelopes, filtros, orden, status o `409` del endpoint
  simple y las consultas legacy.
- No hacer backfill, dual-write no aprobado, migración de documentos
  históricos, TTL de la reserva o eliminación automática de evidencia.
- No definir un IdP, issuer, audience, algoritmo, scope o rol nuevo.
- No usar `ESTADO_DESCONOCIDO` como estado persistido ni inferir éxito por un
  timeout.

### Restricciones de `AGENTS.md` §6

El diseño debe conservar las reglas de código y artefactos del repositorio,
además de las restricciones funcionales anteriores:

1. **Clean Code y nombres:** los identificadores nuevos de código serán
   `AuditCoordinationOperation`, `PrepareAuditUseCase`,
   `CoordinationRepository` y equivalentes en inglés. Los nombres
   `estadoAuditoria`, `estadoCambio`, `idBitacora` y demás nombres
   `Portal-Divisas` son datos de contrato y sólo se expondrán mediante DTOs,
   mappers o adaptadores explícitos.
2. **Contrato y errores:** antes de modificar validación, status o errores se
   revisarán fixtures Java/Bruno; las respuestas conservarán el envelope y el
   casing legacy aprobado.
3. **Artefactos generados:** `dist/` y `dist-tools/` no son fuentes y no se
   editarán manualmente. Cualquier evidencia compilada se regenerará con los
   comandos del proyecto y no se incluirá como implementación.
4. **Cambios restringidos:** durante assessment sólo se actualizarán código,
   fixtures y documentación dentro del alcance aprobado. No se hará dual-write,
   backfill, cambio de esquema, creación/modificación de índices o validadores
   productivos, ni cutover sin aprobación explícita.
5. **Límite de servicio:** Catálogos pertenece a un servicio externo y no existe
   como módulo funcional en este repositorio. No se creará ni incorporará un
   módulo local de Catálogos, ni se reutilizarán código, modelos, providers,
   repositorios o tokens internos de ese servicio. Sus contratos legacy solo
   pueden consultarse como referencia externa.

La revisión final debe presentar evidencia de cada punto; si una decisión de
implementación contradice esta sección, se detiene el workflow y se actualiza
la aprobación o el alcance antes de continuar.

## Decisions

### 1. Agregado y máquina de estados en el dominio

Se introducirá un agregado `AuditCoordinationOperation` con los datos
contractuales, estados técnicos y funcionales, fechas, huella, `idBitacora` y
`historialTransiciones`. Sus métodos de transición validarán:

```text
INICIADA -> PENDIENTE
PENDIENTE -> CONFIRMADA | CANCELADA | EXPIRADA | REQUIERE_RECONCILIACION
EXPIRADA -> REQUIERE_RECONCILIACION
REQUIERE_RECONCILIACION -> CONFIRMADA | CANCELADA | INCONSISTENTE
```

Cada transición producirá un registro append-only con estado anterior, estado
nuevo, motivo, fecha UTC e `idCorrelacion` cuando aplique. La repetición
compatible será una lectura idempotente, no una transición nueva.

**Alternativa descartada:** representar el protocolo como condicionales dentro
del controller. Mezclaría reglas de negocio con HTTP y permitiría estados
imposibles sin una única fuente de invariantes.

### 2. Casos de uso y puertos por operación

La aplicación tendrá casos de uso separados para preparar, confirmar,
cancelar, consultar y reconciliar. Dependerán de puertos de coordinación y de
registro histórico, no de repositorios concretos. El controller sólo traducirá
DTOs, principal, correlación y errores públicos a comandos y respuestas.

El puerto de confirmación expondrá una operación de frontera que coordine la
transición y la creación del evento final. Esto evita que una implementación
HTTP pueda actualizar primero el estado y olvidar el evento, o crear el evento
sin cerrar la operación.

**Alternativa descartada:** reutilizar `RegisterAuditEventUseCase` como
coordinador. El endpoint simple tiene intencionalmente semántica `409` para
duplicados; la coordinación necesita repetición compatible `200`, reservas y
reconciliación.

### 3. Persistencia separada y unicidad real

Se agregará un documento de infraestructura para la base `MonitoreoClientes`,
colección `operacionesAuditoria`, con al menos:

```text
_id, idOperacion, idConsumidor, claveIdempotencia, huellaOperacion,
idModulo, idUsuario, tipoAccion, descripcionAccion, estadoAuditoria,
estadoCambio, fechaCreacion, fechaActualizacion, fechaExpiracion,
historialTransiciones
```

Los campos opcionales conservarán correlación, snapshots mínimos, `idBitacora`,
fechas terminales, intentos, error sanitizado, incidente y retención. Las
fechas serán BSON Date en UTC; los ejemplos y respuestas serán ISO-8601 con
`Z`.

El adaptador creará, sujeto al gate del owner de datos, el índice único:

```javascript
{
  name: "ux_operacionesAuditoria_idConsumidor_claveIdempotencia",
  key: { idConsumidor: 1, claveIdempotencia: 1 },
  unique: true
}
```

La escritura usará compare-and-set y tratará la carrera de clave duplicada
como repetición compatible o conflicto según la huella. La misma frontera se
aplicará al evento final mediante una garantía única de
`idConsumidor + claveIdempotencia` o una consulta de existencia protegida por
la operación atómica del adaptador.

**Alternativa descartada:** `find` seguido de `insert`. Dos solicitudes
concurrentes pueden observar ausencia y crear duplicados.

### 4. Confirmación final como frontera de consistencia

El puerto de persistencia coordinará la transición y el evento final como una
operación de infraestructura única. En motores que permitan una transacción
local de las colecciones centrales, el adaptador usará esa capacidad. Cuando
el adaptador no pueda usarla, el índice único, la transición condicional, el
`idBitacora` persistido y la recuperación idempotente deberán garantizar que
una repetición no cree un segundo evento; una falla ambigua quedará en
`REQUIERE_RECONCILIACION`, nunca en éxito definitivo.

La expiración será lógica: un proceso o lectura elegible cambiará
atómicamente `PENDIENTE` a `EXPIRADA`, agregará historial y conservará la
operación. No se usará TTL sobre `fechaExpiracion`.

**Alternativa descartada:** guardar el estado intermedio en
`bitacoraPortalDivisas`. Mezclaría reservas con eventos históricos y rompería
consultas, ownership y compatibilidad legacy.

### 4.1. Configuración explícita de colecciones

`LOGBOOK_DB` identificará la base `MonitoreoClientes`. La configuración existente
`LOGBOOK_COLLECTION` seguirá apuntando únicamente a
`bitacoraPortalDivisas`; la coordinación usará una variable separada,
`LOGBOOK_COORDINATION_COLLECTION`, cuyo valor propuesto es
`operacionesAuditoria`. Los adaptadores recibirán ambas colecciones dentro de la
misma base y no reutilizarán el documento histórico para guardar estados.

**Alternativa descartada:** derivar el nombre de coordinación concatenando o
reemplazando `LOGBOOK_COLLECTION` en runtime. Haría implícito el contrato de
persistencia y dificultaría validar el despliegue y el rollback.

### 5. Huella canónica e idempotencia

La preparación calculará o validará la huella contractual a partir de una
representación canónica ordenada de `idOperacion`, `idModulo`, `idUsuario`,
`tipoAccion`, `descripcionAccion`, `datosAnteriores` y `datosActuales`.
Normalizará valores y excluirá tokens, headers, correlación, transporte y
timestamps. La huella no se devolverá ni se escribirá en logs.

La clave de idempotencia será opaca, provendrá del consumidor y nunca se
generará en Bitácora. La consulta y todas las transiciones recibirán la
identidad del principal, manteniendo aislamiento por `idConsumidor`.

**Alternativa descartada:** usar `idCorrelacion` como clave. Una correlación
puede abarcar varias llamadas o elementos de un lote y no representa una
operación lógica única.

### 6. Seguridad, DTOs y envelope

Las rutas nuevas usarán la cadena existente `ProxyAuthGuard` y
`AuditConsumerGuard` en ese orden. El guard derivará `idConsumidor` de
`x-id-consumidor`; el body nunca podrá sustituirlo. Los DTOs usarán
whitelist/forbid-extra-fields y límites equivalentes al dominio para
`datosAnteriores`, `datosActuales` y `datosVerificados`.

El mapper de errores distinguirá:

```text
400 VALIDATION_ERROR
401 AUTHENTICATION_FAILED
403 CONSUMER_NOT_AUTHORIZED
404 RESOURCE_NOT_FOUND
409 IDEMPOTENCY_CONFLICT | STATE_TRANSITION_CONFLICT
410 reserva expirada
503 AUDIT_SERVICE_UNAVAILABLE | AUDIT_RESULT_UNKNOWN
500 INTERNAL_ERROR
```

La respuesta conservará `codigo`, `mensaje` y `folio` obligatorios para la
superficie nueva, sin incluir causas de infraestructura. La correlación
faltante se generará por el middleware existente; no será parte de la huella.

### 7. Observabilidad y política de disponibilidad

Se agregarán métricas con dimensiones controladas por servicio, módulo, acción
y estado: pendientes, reconciliaciones, inconsistencias, expiraciones,
timeouts y antigüedad máxima. Logs y trazas conservarán sólo metadatos
correlacionables, códigos seguros, status, latencia y tamaño.

Los reintentos y horarios de reconciliación pertenecen al consumidor, no a
reintentos internos ciegos de Bitácora. La documentación del contrato fijará
500 ms de conexión, 2 s por llamada, máximo de 8 s por operación, dos
reintentos adicionales sólo para fallas elegibles con backoff de 250 ms y
750 ms, y consultas de reconciliación a 1, 5 y 15 minutos con escalamiento a
30 minutos. Una auditoría obligatoria no podrá convertirse en éxito por
degradación silenciosa.

### 8. Feature gate y despliegue

El controller y OpenAPI describirán las rutas como contrato aprobado, pero su
registro efectivo dependerá de una configuración de habilitación y de
los gates documentados. El gate comprobará seguridad, definición de índice,
pruebas de concurrencia con persistencia real, paridad y rollback.

El rollback deshabilitará la coordinación nueva o devolverá tráfico al owner
legacy; no eliminará, reescribirá ni transformará documentos de
`operacionesAuditoria` o `bitacoraPortalDivisas`.

## Risks / Trade-offs

- **[Risk]** MongoDB y DocumentDB pueden diferir en transacciones o errores de
  unicidad. → **Mitigation:** ocultar la diferencia tras el puerto, probar cada
  adaptador con persistencia real y bloquear el gate si no se puede garantizar
  la operación idempotente.
- **[Risk]** Una caída entre la transición y el evento puede dejar estado
  ambiguo. → **Mitigation:** frontera de confirmación en el adaptador, índice
  único, `idBitacora` persistido y estado `REQUIERE_RECONCILIACION`; nunca
  responder éxito concluyente por timeout.
- **[Risk]** La expiración concurrente puede competir con confirmar o cancelar.
  → **Mitigation:** actualizaciones condicionales por estado y fecha,
  conflictos explícitos `409/410` y reconciliación posterior.
- **[Risk]** Snapshots de consumidores pueden incluir PII o secretos. →
  **Mitigation:** allowlist por caso de uso, límites estructurales, redacción
  antes de persistir, fixtures sintéticos y pruebas negativas de logs.
- **[Risk]** Cambiar el controller puede romper paridad legacy. →
  **Mitigation:** separar DTOs/casos de uso coordinados, ejecutar contrato
  Java/Bruno de las tres rutas existentes y mantener pruebas de regresión.
- **[Risk]** Habilitar la ruta antes de provisionar el índice puede crear
  duplicados. → **Mitigation:** feature gate, preflight de datos/índices y
  autorización explícita del gate de infraestructura antes de cualquier cambio
  productivo.

## Migration Plan

1. Implementar dominio, puertos, casos de uso, DTOs, mappers y adaptadores sin
   activar tráfico nuevo; conservar intactos los casos legacy.
2. Actualizar OpenAPI, inventario, matriz de seguridad, runbook, métricas y
   matrices de error; marcar las rutas como TO-BE no habilitadas.
3. Agregar pruebas unitarias y HTTP con memoria, después pruebas de integración
   con MongoDB/DocumentDB temporal, índice único real y limpieza garantizada.
4. Ejecutar búsqueda de secretos/PII, `pnpm lint`, `pnpm architecture`,
   `pnpm test`, pruebas contractuales/paridad disponibles y validación OpenSpec.
5. Registrar la aprobación explícita del 10/12/2026 y ejecutar el preflight de
   owner de datos, seguridad, consumidores, operación y cutover sin modificar
   documentos históricos.
6. Crear el índice aprobado en el entorno objetivo mediante un paso de
   infraestructura separado y validar unicidad antes de habilitar el gate.
7. Habilitar gradualmente las rutas para consumidores autorizados, observar
   métricas y alertas, y verificar confirmación única, cancelación,
   expiración y reconciliación.
8. Si un gate o umbral falla, deshabilitar la feature, volver al flujo aprobado
   legacy y conservar la evidencia para diagnóstico. No hacer rollback
   destructivo sobre documentos.
