# Prompt de implementación: integración transaccional con Bitácora

**Estrategia:** **APROBADA** el 10/12/2026. La aprobación documental no
autoriza por sí sola cambios de datos, dual-write, backfill ni habilitación
productiva sin completar los gates operativos.

Puedes copiar y pegar este prompt en el proyecto `microservice-dvs-logbook`.

---

## Solicitud

Implementa el contrato interno reutilizable para coordinar auditorías síncronas
de `microservice-dvs-siex` y futuros microservicios consumidores de Bitácora.

La fuente técnica y funcional es
`docs/siex-bitacora-audit-technical-functional-spec.md`. El contrato normativo
de la superficie pública es `docs/contract/logbook-inventory.md`; cualquier
cambio posterior a su aprobación debe versionarse o contar con una decisión de
compatibilidad aprobada.

El primer consumidor es SIEX, que administra `SIEX.catCamposRestringidos`.
SIEX no debe consultar ni escribir directamente las colecciones de Bitácora.
Mantén DDD estricto y la separación
`presentation -> application -> domain <- infrastructure`.

## Objetivo y límites

Permitir que un consumidor:

1. reserve una auditoría antes de aplicar un cambio;
2. confirme sólo cuando el cambio de negocio fue efectivo;
3. cancele cuando no hubo cambio efectivo;
4. consulte el estado después de un timeout;
5. reconcilie resultados inciertos o contradictorios.

No se busca una transacción distribuida MongoDB entre microservicios. Se requiere
una máquina de estados persistente, idempotente, auditable y reconciliable.

No realizar sin aprobación explícita y cambio separado:

- backfill, reescritura de documentos históricos o dual-write no aprobado;
- índices sobre datos productivos;
- acceso directo de consumidores a MongoDB/DocumentDB de Bitácora;
- cambios en IdP, issuer, audience, algoritmos, scopes o roles corporativos.

## Compatibilidad obligatoria

Conservar sin romper:

- `POST /api/bitacora`;
- `GET /api/bitacora/:idBitacora`;
- `POST /interno/eventos-de-auditoria`;
- casing, envelope, códigos públicos y comportamiento compatible con Java/Bruno;
- `MonitoreoClientes.bitacoraPortalDivisas`;
- los campos históricos `idModulo`, `idUsuario`, `nombre`,
  `apellidoPaterno`, `apellidoMaterno`, `tipoAccion`,
  `descripcionAccion`, `idConsumidor`, `claveIdempotencia`,
  `idCorrelacion`, `datosAnteriores` y `datosActuales`.

El endpoint simple conserva su comportamiento histórico, incluido `409` para
una clave ya registrada. Las repeticiones compatibles de la coordinación pueden
devolver `200` con el estado existente.

El envelope debe conservar:

```json
{
  "codigo": "200.Portal-Divisas-Configuraciones-Bitacora.200",
  "mensaje": "Operación exitosa.",
  "folio": "synthetic-correlation-001",
  "resultado": {}
}
```

`codigo`, `mensaje` y `folio` son obligatorios; `info`, `detalles` y
`resultado` son opcionales. Los errores usan
`{status}.Portal-Divisas-Configuraciones-Bitacora.{status}`.

## Nombres canónicos y headers

| Concepto | Regla |
| --- | --- |
| Header de consumidor | `x-id-consumidor` |
| Identidad persistida | `idConsumidor`, derivada del header; nunca viene en body |
| Correlación | `idCorrelacion`, asociada a `x-id-correlacion` |
| Descripción | `descripcionAccion` |
| Operación del consumidor | `idOperacion` |
| Idempotencia | `claveIdempotencia` |
| Huella | `huellaOperacion` |

Headers comunes:

```text
token              requerido; validado por el proxy corporativo
x-id-acceso        requerido; validado por la capa corporativa
x-id-consumidor    requerido; identidad confiable y allowlist
x-id-correlacion   opcional; se genera si falta y es la única correlación
Content-Type       application/json en POST
```

En OpenAPI, `x-id-correlacion` se documenta como opcional únicamente en las
seis operaciones internas de auditoría; las rutas legacy no deben recibir ese
parámetro por herencia del controlador. Si falta en una solicitud interna, el
runtime genera y propaga la correlación canónica.

`consumerId` sólo se conserva para leer/mapear evidencia histórica o durante
una transición versionada. `descripcion` sólo se acepta para lectura
compatible del endpoint existente; los nuevos requests y documentos usan
`descripcionAccion`.

Autoriza en este orden: autenticar `token`, validar `x-id-acceso`, extraer
`x-id-consumidor` confiable, comprobar `LOGBOOK_ALLOWED_CONSUMERS` y validar
el payload. `401` aplica a autenticación; `403` a consumidor ausente,
no confiable o no permitido. Ninguna de estas respuestas debe tocar
persistencia ni revelar existencia de eventos.

## Idempotencia

El consumidor genera `claveIdempotencia` antes de llamar a Bitácora y la
persiste junto con su operación o journal. Preferir UUIDv7 opaco, sin usuario,
cuenta, documento, valores del cambio ni PII. Una operación lógica usa una
clave; cada elemento independiente de un lote usa la suya. Bitácora no genera
una clave faltante y `idCorrelacion` no sustituye la idempotencia.

El consumidor calcula `huellaOperacion` como SHA-256 de una representación
canónica que incluya al menos `idOperacion`, `idModulo`, `idUsuario`,
`tipoAccion`, `descripcionAccion`, `datosAnteriores` y `datosActuales`,
con claves ordenadas y valores normalizados. Excluir tokens, headers,
timestamps, transporte y `x-id-correlacion`. Nunca publicar la huella en logs
ni respuestas.

| Situación | Resultado |
| --- | --- |
| Misma clave y misma huella | Devolver estado actual, sin nuevas escrituras |
| Misma clave y huella distinta | `409` `IDEMPOTENCY_CONFLICT` |
| Misma clave en otro consumidor | Operación independiente |
| Clave ausente o inválida | `400`, sin generar clave |
| Timeout sin respuesta concluyente | Consultar primero; no asumir éxito |

No confiar sólo en `find`: solicitudes concurrentes deben competir en el
índice único real y tratar la clave duplicada como repetición compatible o
conflicto según la huella.

## Contrato interno de coordinación

Agregar, sin retirar el endpoint simple:

```text
POST /interno/eventos-de-auditoria/preparar
POST /interno/eventos-de-auditoria/confirmar
POST /interno/eventos-de-auditoria/cancelar
POST /interno/eventos-de-auditoria/reconciliacion
GET  /interno/eventos-de-auditoria/{claveIdempotencia}
```

Estas rutas son contrato TO-BE aprobado y no deben habilitarse hasta completar gates de
seguridad, persistencia, pruebas de idempotencia y aprobación de cutover.

### Preparar

Recibe:

```json
{
  "idOperacion": "op-sintetica-001",
  "claveIdempotencia": "siex-campos-001",
  "idCorrelacion": "corr-sintetica-001",
  "idModulo": "SIEX/CAMPOS_RESTRINGIDOS",
  "idUsuario": "synthetic-user-001",
  "tipoAccion": "REGISTRAR",
  "descripcionAccion": "Alta sintética de campo restringido",
  "datosAnteriores": null,
  "datosActuales": { "entidad": "valor-sintetico" }
}
```

Obligatorios: `idOperacion`, `claveIdempotencia`, `idModulo`,
`idUsuario`, `tipoAccion` y `descripcionAccion`. Opcionales:
`idCorrelacion`, `datosAnteriores` y `datosActuales`. No aceptar
`idConsumidor` en body. Crear o recuperar la operación con transición
`INICIADA -> PENDIENTE`; una nueva responde `201`, una repetición compatible
`200`, y una huella distinta `409`.

### Confirmar

Requiere `idOperacion`, `claveIdempotencia` y motivo
`CAMBIO_APLICADO`. Sólo permite `PENDIENTE -> CONFIRMADA` y crea exactamente
un evento en `bitacoraPortalDivisas`. Una repetición compatible devuelve `200`
con el mismo `idBitacora`. Confirmar `CANCELADA` o `EXPIRADA` devuelve
`409` o `410`.

### Cancelar

Requiere `idOperacion`, `claveIdempotencia` y uno de
`CAMBIO_NO_APLICADO`, `DUPLICADO_SIN_CAMBIO` o `VALIDACION_NEGOCIO`.
Sólo cancela una reserva no confirmada. Repetir devuelve `200` con
`CANCELADA`; no borra coordinación ni crea evento histórico.

### Consultar

No recibe body y sólo devuelve la operación del consumidor autenticado. Una
existente responde `200` con estado, fechas y resumen de
`historialTransiciones`; una inexistente responde `404` sin revelar si existe
para otro consumidor. Una expirada se consulta con `200` y `EXPIRADA`.

### Reconciliar

Requiere `idOperacion`, `claveIdempotencia`,
`resultadoReconciliacion` y `motivo`. Acepta `APLICADO`,
`NO_APLICADO`, `DESCONOCIDO` e `INCONSISTENTE`:

- `APLICADO` -> `CONFIRMADA` y crea el evento si no existe.
- `NO_APLICADO` -> `CANCELADA` si la transición es válida.
- `DESCONOCIDO` conserva `REQUIERE_RECONCILIACION`.
- `INCONSISTENTE` conserva evidencia, marca incidente y no altera un evento
  histórico confirmado.

Debe ser idempotente y no sustituye confirmar/cancelar cuando el resultado es
concluyente.

## Estados y persistencia

Usar `estadoAuditoria` y `estadoCambio`:

```text
INICIADA -> PENDIENTE
PENDIENTE -> CONFIRMADA | CANCELADA | EXPIRADA | REQUIERE_RECONCILIACION
EXPIRADA -> REQUIERE_RECONCILIACION
REQUIERE_RECONCILIACION -> CONFIRMADA | CANCELADA | INCONSISTENTE
```

Estados técnicos:

```text
INICIADA, PENDIENTE, CONFIRMADA, CANCELADA, EXPIRADA,
REQUIERE_RECONCILIACION, INCONSISTENTE
```

Estados funcionales:

```text
CAMBIO_INICIADO, CAMBIO_PENDIENTE, CAMBIO_APLICADO,
CAMBIO_CONFIRMADO, CAMBIO_CANCELADO, CAMBIO_EXPIRADO,
CAMBIO_REQUIERE_RECONCILIACION, CAMBIO_INCONSISTENTE
```

`ESTADO_DESCONOCIDO` es una observación temporal, nunca un estado final.
No confirmar sin evidencia de cambio efectivo ni regresar de un estado terminal
sin reconciliación y decisión operativa.

Separar responsabilidades:

| Colección | Uso |
| --- | --- |
| `MonitoreoClientes.bitacoraPortalDivisas` | Evento histórico/final legacy |
| `MonitoreoClientes.operacionesAuditoria` | Estado, idempotencia e historial |
| Journal del consumidor, opcional | Evidencia del cambio propio; no sustituye Bitácora |

La base lógica de ambas colecciones es `MonitoreoClientes`. La configuración
debe distinguir la colección histórica de la colección de coordinación:

```dotenv
LOGBOOK_DB=MonitoreoClientes
LOGBOOK_COLLECTION=bitacoraPortalDivisas
LOGBOOK_COORDINATION_COLLECTION=operacionesAuditoria
```

`bitacoraPortalDivisas` no debe contener `estadoAuditoria`, `estadoCambio`,
`fechaExpiracion` ni `historialTransiciones`; esos campos pertenecen a
`operacionesAuditoria`. La expiración de una reserva no elimina ni modifica un
evento histórico ya confirmado.

Campos obligatorios de `operacionesAuditoria`:

```text
_id, idOperacion, idConsumidor, claveIdempotencia, huellaOperacion,
idModulo, idUsuario, tipoAccion, descripcionAccion, estadoAuditoria,
estadoCambio, fechaCreacion, fechaActualizacion, fechaExpiracion,
historialTransiciones
```

Opcionales/condicionales:

```text
idCorrelacion, nombre, apellidoPaterno, apellidoMaterno,
datosAnteriores, datosActuales, idBitacora, fechaConfirmacion,
fechaCancelacion, fechaReconciliacion, numeroIntentosReconciliacion,
ultimoCodigoError, requiereIncidente, fechaRetencion
```

Guardar fechas en UTC como BSON Date; serializar ejemplos como ISO-8601 con
`Z`. `historialTransiciones` es append-only e incluye
`estadoAnterior`, `estadoNuevo`, `codigoMotivo`, `fechaTransicion` y,
cuando aplique, `idCorrelacion`.

Índice único aprobado para la estrategia el 10/12/2026; su creación efectiva
queda sujeta al gate de infraestructura y a autorización explícita:

```javascript
{
  name: "ux_operacionesAuditoria_idConsumidor_claveIdempotencia",
  key: { idConsumidor: 1, claveIdempotencia: 1 },
  unique: true
}
```

La expiración es lógica: cambiar atómicamente `PENDIENTE` a `EXPIRADA`,
agregar historial y conservar evidencia. No usar TTL sobre `fechaExpiracion`.

Los mappers deben mapear `consumerId -> idConsumidor`,
`descripcion -> descripcionAccion`, `moduleId -> idModulo`,
`action -> tipoAccion` y `previousState/currentState ->
datosAnteriores/datosActuales` sólo donde exista evidencia. No hacer backfill,
reescritura ni compartir modelos de dominio con documentos legacy.

## Política, timeouts y reconciliación

Cada consumidor declara por acción:

| Política | Comportamiento |
| --- | --- |
| `AUDITORIA_OBLIGATORIA` | No éxito definitivo sin auditoría confirmada |
| `AUDITORIA_DEGRADABLE` | Puede continuar con alerta y trazabilidad |
| `SIN_AUDITORIA` | Sólo con aprobación explícita |

Como regla inicial, altas, bajas, actualizaciones y cambios de estatus
administrativos son obligatorios. Nunca hacer bypass silencioso.

| Parámetro | Valor inicial |
| --- | ---: |
| Conexión | 500 ms |
| Cada llamada remota | 2 s |
| Operación completa | 5–8 s, máximo 8 s |
| Reserva pendiente | 2 min |
| Reconciliación | 1 min, 5 min y 15 min |
| Escalamiento | 30 min |

No usar retry ciego. Permitir como máximo dos reintentos adicionales con
backoff de `250 ms` y `750 ms`, sólo para timeout, falla transitoria o
`503`, usando la misma clave y huella. No reintentar automáticamente
`400`, `401`, `403`, `404` ni conflictos.

Ante respuesta perdida: conservar evidencia, consultar por consumidor y clave,
repetir sólo una transición compatible y, si persiste la incertidumbre,
persistir `REQUIERE_RECONCILIACION`. Una auditoría obligatoria no puede
responder éxito definitivo en ese estado.

| Estado consumidor | Estado Bitácora | Acción |
| --- | --- | --- |
| No aplicado | `PENDIENTE` | Cancelar idempotentemente |
| Aplicado | `PENDIENTE` | Confirmar idempotentemente |
| Aplicado | `CONFIRMADA` | Cerrar sin otro evento |
| No aplicado | `CONFIRMADA` | Marcar `INCONSISTENTE` e incidente |
| Desconocido | Cualquiera | Mantener reconciliación pendiente |

Comparar siempre estado central, dato real del consumidor y journal local si
existe. No inferir éxito o fallo sólo por timeout.

## Seguridad, datos y observabilidad

No registrar ni devolver tokens, credenciales, llaves, cookies, JWT completos,
headers de autenticación, cuerpos o documentos completos, consultas, PII
innecesaria ni snapshots completos.

Conservar sólo `idCorrelacion` no sensible, operación, status, latencia, tamaño,
redacción y códigos seguros. No usar identificadores de consumidor como dimensión
por defecto; si se requiere, usar alias aprobado. El servicio no tiene gateway y
no mantiene métricas locales; el monitoreo permitido es el corporativo configurado.

`datosAnteriores` y `datosActuales` deben ser mínimos y tener allowlist por
consumidor/caso de uso. Rechazar claves que comiencen con `$`, contengan
`.` o introduzcan operadores NoSQL; limitar profundidad, cantidad, tamaño y
longitud. Omitir o tokenizar secretos, PII, archivos, binarios y documentos
completos.

Métricas mínimas:

```text
auditoria_consumidor_pendiente_total
auditoria_consumidor_requiere_reconciliacion_total
auditoria_consumidor_inconsistente_total
auditoria_consumidor_expirada_total
auditoria_consumidor_timeout_total
auditoria_consumidor_antiguedad_maxima_segundos
```

Usar dimensiones controladas como servicio, módulo, acción y estado. Alertar
mediante el sistema corporativo de incidentes.

## Errores públicos

| HTTP | Código interno | Uso |
| ---: | --- | --- |
| `400` | `VALIDATION_ERROR` | Payload inválido, extras, límites o formato |
| `401` | `AUTHENTICATION_FAILED` | `token`/`x-id-acceso` ausentes o inválidos |
| `403` | `CONSUMER_NOT_AUTHORIZED` | Consumidor ausente, no confiable o no permitido |
| `404` | `RESOURCE_NOT_FOUND` | Operación inexistente para ese consumidor |
| `409` | `IDEMPOTENCY_CONFLICT` | Misma clave con datos diferentes |
| `409` | `STATE_TRANSITION_CONFLICT` | Transición incompatible |
| `410` | — | Reserva expirada para transición normal |
| `503` | `AUDIT_SERVICE_UNAVAILABLE` | Dependencia no disponible |
| `503` | `AUDIT_RESULT_UNKNOWN` | Timeout sin resultado concluyente |
| `500` | `INTERNAL_ERROR` | Falla interna no clasificable |

No exponer causas de infraestructura, persistencia, headers, credenciales o
datos del evento.

## Pruebas requeridas

Separar contrato legacy de coordinación TO-BE. Las consultas y el endpoint
simple se comparan contra Java y Bruno conservando status, casing, envelope,
filtros, orden y errores. Los endpoints nuevos se validan contra esta
especificación, OpenAPI y sus oráculos de estado. Usar sólo fixtures sintéticos
y colecciones temporales.

Como mínimo cubrir:

1. preparación nueva y repetida;
2. confirmación nueva y repetida con un solo evento;
3. cancelación, cancelación posterior a confirmación y expiración lógica;
4. consulta autorizada y consumidor no autorizado;
5. `401` por credenciales ausentes/inválidas;
6. payload inválido, propiedades extra y límites;
7. concurrencia con índice único real;
8. misma clave con huella distinta y aislamiento por consumidor;
9. timeout, consulta y `REQUIERE_RECONCILIACION`;
10. las cinco combinaciones de reconciliación;
11. ausencia de secretos, headers, cuerpos completos y PII en logs;
12. compatibilidad del endpoint simple y fallas de persistencia seguras;
13. auditoría obligatoria sin éxito definitivo antes de confirmar.

La prueba de unicidad debe ejecutar preparación y confirmación concurrentes,
conflicto de huella y aislamiento por consumidor con MongoDB/DocumentDB real de
prueba e índice único habilitado; un mock basado sólo en `find` no basta.

## Entregables y gates

1. Proposal/spec/design/tasks OpenSpec coherentes.
2. Contrato HTTP y OpenAPI actualizados.
3. DTOs, dominio, documentos y mappers explícitos por capa.
4. Estados, transiciones, expiración e historial append-only.
5. Persistencia e índice único sujetos a aprobación.
6. Seguridad, allowlist y redacción.
7. Pruebas unitarias, HTTP, contrato, persistencia, concurrencia, seguridad y
   reconciliación.
8. Documentación de reconciliación, métricas, alertas y runbook.
9. Evidencia separada de paridad Java/Bruno para legacy y contrato nuevo.

Antes de habilitar producción documentar fuentes de evidencia, riesgos, gaps,
aprobaciones, rollback, telemetría correlacionable y gates de cutover. No
incluir valores reales de infraestructura, credenciales, tokens, headers, PII
ni documentos productivos en código, fixtures, logs o documentación.
