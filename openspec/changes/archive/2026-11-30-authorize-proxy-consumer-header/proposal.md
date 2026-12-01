# Proposal

## Why

`AuditConsumerGuard` actualmente busca `request.user.consumerId`, pero el guard corporativo de proxy sólo valida el `token` y no crea ese principal, por lo que consumidores válidos reciben `403`. El equipo confirmó por correo corporativo que el proxy interno elimina cualquier valor entrante de `consumerId`, autentica al consumidor y reinserta un header confiable después de la autenticación.

## What Changes

- **BREAKING**: requerir el header `consumerId` en las tres operaciones HTTP de `logbook`, además de los headers corporativos existentes.
- Extraer `consumerId` únicamente después de que `ProxyAuthGuard` valide el `token`.
- Autorizar el valor recibido mediante `LOGBOOK_ALLOWED_CONSUMERS` antes de consultar o persistir eventos.
- Responder `403` cuando `consumerId` no corresponda a un consumidor permitido; conservar `401` para una credencial de proxy ausente o inválida.
- Construir el principal de auditoría desde el header confiable y conservarlo para la identidad técnica del registro.
- Documentar como premisa aprobada que el proxy elimina el header suministrado por el cliente y lo reinserta tras autenticar, sin convertir esa premisa en un gate de implementación o despliegue.
- Agregar pruebas positivas y negativas de allowlist y ausencia de efectos antes del rechazo, sin registrar el header ni otros datos sensibles.

## Capabilities

### New Capabilities

- `logbook-consumer-authorization`: Autenticación por proxy y autorización de consumidores de Bitácora mediante un header `consumerId` inyectado de forma confiable y una allowlist local.

### Modified Capabilities

Ninguna; el proyecto no tiene especificaciones principales publicadas todavía.

## Impact

- Código: guard y adaptador de autorización de `logbook`, contratos de aplicación, configuración y composición de `LogbookModule`.
- API: `POST /api/bitacora`, `GET /api/bitacora/:idBitacora` y `POST /interno/eventos-de-auditoria` requerirán `consumerId`.
- Pruebas: HTTP, seguridad, configuración y composición.
- Documentación: inventario contractual, matriz de seguridad, README y ejemplo de entorno.
- Sistemas externos: se asume cumplido el contrato aprobado del proxy; no se modifica ni verifica su configuración y no cambia la base de datos ni la colección.
