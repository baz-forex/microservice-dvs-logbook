# Matriz de seguridad de Logbook

**Estado:** estrategia de seguridad **APROBADA** el 10/12/2026; la habilitación
operativa permanece sujeta a sus gates.
**Regla:** esta matriz no selecciona IdP, issuer, audience, JWKS, scopes ni
roles que no estén demostrados por el mecanismo corporativo aprobado.

El header canónico del consumidor es `x-id-consumidor`; `consumerId` no
autoriza al consumidor. El header canónico de correlación es
`x-id-correlacion`; `x-correlation-id` se ignora y no funciona como alias ni
fallback. Ambos nombres legacy sólo aparecen como evidencia histórica.

## Operaciones

| Operación | Método/ruta | Actor permitido | Autenticación | Autorización | Resultado no autorizado |
|---|---|---|---|---|---|
| Consulta filtrada | `POST /api/bitacora` | Consumidor autorizado | `ProxyAuthGuard` valida `token`; `KeysGuard` valida `x-id-acceso` antes de leer `x-id-consumidor` | Coincidencia exacta del consumidor confiable en `LOGBOOK_ALLOWED_CONSUMERS` | `401` si falla autenticación/acceso; `403` si falta o no está permitido el consumidor |
| Consulta por identificador | `GET /api/bitacora/{idBitacora}` | Consumidor autorizado | `ProxyAuthGuard` + `KeysGuard`, antes de `AuditConsumerGuard` | Coincidencia exacta del consumidor confiable en `LOGBOOK_ALLOWED_CONSUMERS` | `401`/`403`, sin consultar ni revelar el evento |
| Registro nuevo TO-BE | `POST /interno/eventos-de-auditoria` | Sólo microservicios registrados y autorizados | `ProxyAuthGuard` + `KeysGuard`, antes de leer `x-id-consumidor` | Coincidencia exacta del consumidor confiable en `LOGBOOK_ALLOWED_CONSUMERS` | `401`/`403`, antes de resolver o persistir el evento |
| Preparar coordinación TO-BE | `POST /interno/eventos-de-auditoria/preparar` | Consumidor autorizado | `ProxyAuthGuard` + `KeysGuard`, antes de `AuditConsumerGuard` | Consumidor confiable en `LOGBOOK_ALLOWED_CONSUMERS`; clave aislada por consumidor | `401`/`403`, sin crear reserva |
| Confirmar coordinación TO-BE | `POST /interno/eventos-de-auditoria/confirmar` | Consumidor autorizado | `ProxyAuthGuard` + `KeysGuard`, antes de `AuditConsumerGuard` | Consumidor confiable y operación perteneciente al principal | `401`/`403`, sin modificar operación ni evento |
| Cancelar coordinación TO-BE | `POST /interno/eventos-de-auditoria/cancelar` | Consumidor autorizado | `ProxyAuthGuard` + `KeysGuard`, antes de `AuditConsumerGuard` | Consumidor confiable y operación perteneciente al principal | `401`/`403`, sin modificar operación |
| Consultar coordinación TO-BE | `GET /interno/eventos-de-auditoria/{claveIdempotencia}` | Consumidor autorizado | `ProxyAuthGuard` + `KeysGuard`, antes de `AuditConsumerGuard` | Consulta limitada a `x-id-consumidor` autenticado | `401`/`403`/`404`, sin revelar operaciones ajenas |
| Reconciliar coordinación TO-BE | `POST /interno/eventos-de-auditoria/reconciliacion` | Consumidor autorizado | `ProxyAuthGuard` + `KeysGuard`, antes de `AuditConsumerGuard` | Consumidor confiable y operación perteneciente al principal | `401`/`403`, sin alterar evidencia ajena |

## Visibilidad OpenAPI de headers

Las seis operaciones bajo `/interno/eventos-de-auditoria` declaran en OpenAPI
`token`, `x-id-acceso` y `x-id-consumidor` como headers requeridos, además de
`x-id-correlacion` como header opcional. Las operaciones legacy
`/api/bitacora` no declaran ese parámetro adicional; el runtime puede generar
la correlación de respuesta cuando no recibe un header de entrada.

La allowlist debe ser una configuración aprobada y auditable. No se considera
válido autorizar por nombre enviado en el body o por `moduleId`. Se acepta como
premisa aprobada que el proxy elimina cualquier `x-id-consumidor` entrante,
autentica al consumidor y reinserta el header confiable. Este repositorio no
configura ni verifica esa conducta.

Las rutas de coordinación son contrato TO-BE aprobado y permanecen deshabilitadas hasta
cerrar los gates de seguridad, datos, persistencia, pruebas y cutover. Bitácora
es dueña de `MonitoreoClientes.operacionesAuditoria` y
`MonitoreoClientes.bitacoraPortalDivisas`; ningún consumidor puede leer o
escribir esas colecciones directamente.

## Matriz de respuestas

| Condición | Status | Acción obligatoria |
|---|---:|---|
| `token` ausente, inválido o expirado | `401` | No leer ni utilizar `x-id-consumidor`; no ejecutar caso de uso; detalle público sin secretos. |
| `x-id-acceso` ausente, inválido o dependencia no disponible | `401` | No hacer bypass; no ejecutar caso de uso; detalle público sin causa interna. |
| `x-id-consumidor` ausente o no incluido en la allowlist | `403` | No consultar ni modificar datos; no revelar existencia de eventos. |
| Request inválido o límite excedido | `400` | Rechazar antes de persistencia; no registrar body completo. |
| `idConsumidor + claveIdempotencia` ya persistidos | `409` | No duplicar escritura; emitir sólo metadatos correlacionables. |
| Misma clave con datos diferentes | `409` | `IDEMPOTENCY_CONFLICT`; detener reintentos automáticos y no modificar el evento existente. |
| Confirmación repetida compatible | `200` | `IDEMPOTENT_STATE_RETURNED`; devolver el estado existente sin nueva escritura. |
| Falla interna de persistencia | `500` | Redactar causa; aplicar política `audit-required`/`non-critical`. |
| Bitácora no disponible antes de conocer el resultado | `503` | `AUDIT_SERVICE_UNAVAILABLE`; reintentar con backoff y la misma clave; no hacer bypass. |
| Timeout sin respuesta concluyente | `503` | `AUDIT_RESULT_UNKNOWN`; no devolver éxito, persistir `REQUIERE_RECONCILIACION` y consultar primero por clave. |

## Datos y observabilidad

- La autorización técnica y el límite de idempotencia se obtienen del
  `x-id-consumidor` inyectado por el proxy y autorizado localmente. La identidad
  funcional `idUsuario` y los nombres permitidos provienen del payload validado;
  el consumidor no puede cambiar el principal técnico mediante el payload.
- `AuditConsumerGuard` sólo autoriza `x-id-consumidor`; no inyecta ni invoca
  `ProxyAuthGuard`. La autenticación y el acceso corporativo se declaran
  directamente en cada handler.
- `claveIdempotencia`, `idUsuario`, `idModulo`, `tipoAccion`, `descripcion`,
  nombres opcionales y `datosAnteriores`/`datosActuales` siguen los límites de
  entrada. `id` y `idCorrelacion` no son propiedades aceptadas del payload.
- No se registran valores de `token`, `x-id-acceso`, `x-id-consumidor`,
  `idConsumidor`, `x-id-correlacion`, `idCorrelacion`, la allowlist, credenciales,
  llaves, PII no necesaria ni cuerpos completos.
- Los logs conservan únicamente `idCorrelacion`, operación, status, latencia y
  resultado de redacción. No existen métricas locales; el monitoreo permitido es
  el mecanismo corporativo configurado.
- `RedactingLogger` bloquea mensajes sensibles conocidos de
  `@gs/crypto@0.1.1`; si el patrón cambia y la prueba de marcadores falla, no
  se habilita el flujo hasta actualizar la dependencia o la frontera.
- Los fixtures usan identidades y valores sintéticos.

Un fixture sintético es creado desde cero y no es una copia anonimizada de
producción. No se permiten exportaciones, respuestas reales, headers, tokens,
PII ni snapshots de negocio reales en fixtures, pruebas o ejemplos.

Los errores sólo registran `idCorrelacion`, operación, status, latencia,
dependencia abstracta, intento y estado de reconciliación cuando aplique. No se
registran bodies, credenciales, headers, PII, stack traces ni respuestas de
dependencias.

## Aprobaciones y gates

Antes de habilitar consumidores se requiere evidencia de:

1. owner de la allowlist de microservicios;
2. contrato del adaptador corporativo y pruebas negativas `401/403`;
3. clasificación de PII, retención y acceso de soporte;
4. pruebas de idempotencia `409` sin escrituras duplicadas;
5. timeout, `500/503`, correlación y rollback por routing;
6. aprobación de equipos funcionales, arquitectura, seguridad y datos.
