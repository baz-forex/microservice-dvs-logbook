# Matriz de seguridad de Logbook

**Estado:** contrato TO-BE pendiente de habilitación operativa.  
**Regla:** esta matriz no selecciona IdP, issuer, audience, JWKS, scopes ni
roles que no estén demostrados por el mecanismo corporativo aprobado.

El header canónico del consumidor es `x-id-consumidor`. `consumerId` sólo se
conserva como compatibilidad histórica durante una transición versionada.

## Operaciones

| Operación | Método/ruta | Actor permitido | Autenticación | Autorización | Resultado no autorizado |
|---|---|---|---|---|---|
| Consulta filtrada legacy | `POST /api/bitacora` | Consumidor autorizado durante coexistencia | `ProxyAuthGuard` valida `token`; `KeysGuard` valida `x-id-acceso` antes de leer `x-id-consumidor` | Coincidencia exacta del consumidor confiable en `LOGBOOK_ALLOWED_CONSUMERS` | `401` si falla autenticación/acceso; `403` si falta o no está permitido el consumidor |
| Consulta por identificador legacy | `GET /api/bitacora/{idBitacora}` | Consumidor autorizado durante coexistencia | `ProxyAuthGuard` + `KeysGuard`, antes de `AuditConsumerGuard` | Coincidencia exacta del consumidor confiable en `LOGBOOK_ALLOWED_CONSUMERS` | `401`/`403`, sin consultar ni revelar el evento |
| Registro nuevo TO-BE | `POST /interno/eventos-de-auditoria` | Sólo microservicios registrados y autorizados | `ProxyAuthGuard` + `KeysGuard`, antes de leer `x-id-consumidor` | Coincidencia exacta del consumidor confiable en `LOGBOOK_ALLOWED_CONSUMERS` | `401`/`403`, antes de resolver o persistir el evento |

La allowlist debe ser una configuración aprobada y auditable. No se considera
válido autorizar por nombre enviado en el body o por `moduleId`. Se acepta como
premisa aprobada que el proxy elimina cualquier `x-id-consumidor` entrante,
autentica al consumidor y reinserta el header confiable. Este repositorio no
configura ni verifica esa conducta.

## Matriz de respuestas

| Condición | Status | Acción obligatoria |
|---|---:|---|
| `token` ausente, inválido o expirado | `401` | No leer ni utilizar `x-id-consumidor`; no ejecutar caso de uso; detalle público sin secretos. |
| `x-id-acceso` ausente, inválido o dependencia no disponible | `401` | No hacer bypass; no ejecutar caso de uso; detalle público sin causa interna. |
| `x-id-consumidor` ausente o no incluido en la allowlist | `403` | No consultar ni modificar datos; no revelar existencia de eventos. |
| Request inválido o límite excedido | `400` | Rechazar antes de persistencia; no registrar body completo. |
| `consumerId + claveIdempotencia` ya persistidos | `409` | No duplicar escritura; emitir sólo metadatos correlacionables. |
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
- No se registran valores de `token`, `x-id-acceso`, `x-id-consumidor`, la allowlist,
  credenciales, llaves, PII no necesaria ni cuerpos completos.
- Logs y métricas conservan únicamente `traceId`, `requestId` o
  `idCorrelacion`, operación, status, latencia y resultado de redacción.
- `RedactingLogger` bloquea mensajes sensibles conocidos de
  `@gs/crypto@0.1.1`; si el patrón cambia y la prueba de marcadores falla, no
  se habilita el flujo hasta actualizar la dependencia o la frontera.
- Los fixtures usan identidades y valores sintéticos.

Un fixture sintético es creado desde cero y no es una copia anonimizada de
producción. No se permiten exportaciones, respuestas reales, headers, tokens,
PII ni snapshots de negocio reales en fixtures, pruebas o ejemplos.

Los errores sólo registran `traceId`/`requestId`, operación, status, latencia,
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
