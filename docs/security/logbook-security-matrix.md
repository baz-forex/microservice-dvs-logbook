# Matriz de seguridad de Logbook

**Estado:** contrato TO-BE pendiente de habilitación operativa.  
**Regla:** esta matriz no selecciona IdP, issuer, audience, JWKS, scopes ni
roles que no estén demostrados por el mecanismo corporativo aprobado.

## Operaciones

| Operación | Método/ruta | Actor permitido | Autenticación | Autorización | Resultado no autorizado |
|---|---|---|---|---|---|
| Consulta filtrada legacy | `POST /api/bitacora` | Consumidor legacy autorizado durante coexistencia | Mecanismo corporativo equivalente a la ruta legacy | Permiso de consulta de Bitácora | `401` si no hay credencial; `403` si el consumidor no tiene permiso |
| Consulta por identificador legacy | `GET /api/bitacora/{idBitacora}` | Consumidor legacy autorizado durante coexistencia | Mecanismo corporativo equivalente a la ruta legacy | Permiso de consulta de Bitácora | `401`/`403`, sin revelar el evento |
| Registro nuevo TO-BE | `POST /interno/eventos-de-auditoria` | Sólo microservicios registrados y autorizados | Comunicación servicio-a-servicio mediante adaptador corporativo aprobado | Allowlist de consumidor + permiso de registro de auditoría | `401`/`403`, antes de resolver/persistir el evento |

La allowlist debe ser una configuración aprobada y auditable. No se considera
válido autorizar por nombre enviado en el body, por `moduleId` o por un header
no validado por el adaptador corporativo.

## Matriz de respuestas

| Condición | Status | Acción obligatoria |
|---|---:|---|
| Credencial ausente, inválida o expirada | `401` | No ejecutar caso de uso; detalle público sin secretos. |
| Identidad válida pero consumidor sin permiso | `403` | No consultar ni modificar datos; no revelar existencia de eventos. |
| Request inválido o límite excedido | `400` | Rechazar antes de persistencia; no registrar body completo. |
| Identificador ya persistido | `409` | No duplicar escritura; emitir sólo metadatos correlacionables. |
| Falla interna de persistencia | `500` | Redactar causa; aplicar política `audit-required`/`non-critical`. |
| Timeout o dependencia no disponible | `503` | No hacer bypass de autorización; conservar evidencia correlacionable. |

## Datos y observabilidad

- La identidad se obtiene del principal servicio-a-servicio; el consumidor no
  puede suplantarla mediante el payload.
- `id`, `moduleId`, `action`, `description`, estados anterior/actual y
  `correlationId` siguen los límites de `AuditEvent`.
- No se registran tokens, credenciales, llaves, headers reales, PII no
  necesaria ni cuerpos completos.
- Logs y métricas conservan únicamente `traceId`, `requestId` o
  `correlationId`, operación, status, latencia y resultado de redacción.
- Los fixtures usan identidades y valores sintéticos.

## Aprobaciones y gates

Antes de habilitar consumidores se requiere evidencia de:

1. owner de la allowlist de microservicios;
2. contrato del adaptador corporativo y pruebas negativas `401/403`;
3. clasificación de PII, retención y acceso de soporte;
4. pruebas de idempotencia `409` sin escrituras duplicadas;
5. timeout, `500/503`, correlación y rollback por routing;
6. aprobación de equipos funcionales, arquitectura, seguridad y datos.

