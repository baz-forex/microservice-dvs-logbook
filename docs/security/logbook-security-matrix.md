# Matriz de seguridad de Logbook

**Estado:** contrato TO-BE pendiente de habilitación operativa.  
**Regla:** esta matriz no selecciona IdP, issuer, audience, JWKS, scopes ni
roles que no estén demostrados por el mecanismo corporativo aprobado.

## Operaciones

| Operación | Método/ruta | Actor permitido | Autenticación | Autorización | Resultado no autorizado |
|---|---|---|---|---|---|
| Consulta filtrada legacy | `POST /api/bitacora` | Consumidor autorizado durante coexistencia | `ProxyAuthGuard` valida `token`; `KeysGuard` valida `x-id-acceso` antes de leer `consumerId` | Coincidencia exacta de `consumerId` en `LOGBOOK_ALLOWED_CONSUMERS` | `401` si falla autenticación/acceso; `403` si falta o no está permitido `consumerId` |
| Consulta por identificador legacy | `GET /api/bitacora/{idBitacora}` | Consumidor autorizado durante coexistencia | `ProxyAuthGuard` + `KeysGuard`, antes de `AuditConsumerGuard` | Coincidencia exacta de `consumerId` en `LOGBOOK_ALLOWED_CONSUMERS` | `401`/`403`, sin consultar ni revelar el evento |
| Registro nuevo TO-BE | `POST /interno/eventos-de-auditoria` | Sólo microservicios registrados y autorizados | `ProxyAuthGuard` + `KeysGuard`, antes de leer `consumerId` | Coincidencia exacta de `consumerId` en `LOGBOOK_ALLOWED_CONSUMERS` | `401`/`403`, antes de resolver o persistir el evento |

La allowlist debe ser una configuración aprobada y auditable. No se considera
válido autorizar por nombre enviado en el body o por `moduleId`. Se acepta como
premisa aprobada que el proxy elimina cualquier `consumerId` entrante, autentica
al consumidor y reinserta el header confiable. Este repositorio no configura ni
verifica esa conducta.

## Matriz de respuestas

| Condición | Status | Acción obligatoria |
|---|---:|---|
| `token` ausente, inválido o expirado | `401` | No leer ni utilizar `consumerId`; no ejecutar caso de uso; detalle público sin secretos. |
| `x-id-acceso` ausente, inválido o dependencia no disponible | `401` | No hacer bypass; no ejecutar caso de uso; detalle público sin causa interna. |
| `consumerId` ausente o no incluido en la allowlist | `403` | No consultar ni modificar datos; no revelar existencia de eventos. |
| Request inválido o límite excedido | `400` | Rechazar antes de persistencia; no registrar body completo. |
| `consumerId + claveIdempotencia` ya persistidos | `409` | No duplicar escritura; emitir sólo metadatos correlacionables. |
| Falla interna de persistencia | `500` | Redactar causa; aplicar política `audit-required`/`non-critical`. |
| Timeout o dependencia no disponible | `503` | No hacer bypass de autorización; conservar evidencia correlacionable. |

## Datos y observabilidad

- La autorización técnica y el límite de idempotencia se obtienen del
  `consumerId` inyectado por el proxy y autorizado localmente. La identidad
  funcional `idUsuario` y los nombres permitidos provienen del payload validado;
  el consumidor no puede cambiar el principal técnico mediante el payload.
- `AuditConsumerGuard` sólo autoriza `consumerId`; no inyecta ni invoca
  `ProxyAuthGuard`. La autenticación y el acceso corporativo se declaran
  directamente en cada handler.
- `claveIdempotencia`, `idUsuario`, `idModulo`, `tipoAccion`, `descripcion`,
  nombres opcionales y `datosAnteriores`/`datosActuales` siguen los límites de
  entrada. `id` y `correlationId` no son propiedades aceptadas del payload.
- No se registran valores de `token`, `x-id-acceso`, `consumerId`, la allowlist,
  credenciales, llaves, PII no necesaria ni cuerpos completos.
- Logs y métricas conservan únicamente `traceId`, `requestId` o
  `correlationId`, operación, status, latencia y resultado de redacción.
- `RedactingLogger` bloquea mensajes sensibles conocidos de
  `@gs/crypto@0.1.1`; si el patrón cambia y la prueba de marcadores falla, no
  se habilita el flujo hasta actualizar la dependencia o la frontera.
- Los fixtures usan identidades y valores sintéticos.

## Aprobaciones y gates

Antes de habilitar consumidores se requiere evidencia de:

1. owner de la allowlist de microservicios;
2. contrato del adaptador corporativo y pruebas negativas `401/403`;
3. clasificación de PII, retención y acceso de soporte;
4. pruebas de idempotencia `409` sin escrituras duplicadas;
5. timeout, `500/503`, correlación y rollback por routing;
6. aprobación de equipos funcionales, arquitectura, seguridad y datos.
