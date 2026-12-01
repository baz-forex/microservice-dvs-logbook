# Design

## Context

Ver `proposal.md` para la motivación y `specs/logbook-consumer-authorization/spec.md` para el contrato. Hoy `AuditConsumerGuard` ejecuta `ProxyAuthGuard` y después intenta autorizar `request.user`, pero el paquete `@gs/proxy` verifica el `token` sin poblar ese principal. Las tres rutas de `LogbookController` comparten el guard, y el registro reutiliza el principal autorizado como identidad técnica del evento.

La confianza en `consumerId` se acepta a partir de la confirmación corporativa recibida: el proxy elimina cualquier valor recibido del cliente, autentica al consumidor y agrega el header posteriormente. El proyecto no verificará ese comportamiento ni lo tratará como gate.

## Goals / Non-Goals

**Goals:**

- Mantener separadas la autenticación del proxy (`401`) y la autorización local por allowlist (`403`).
- Extraer `consumerId` después de autenticar y comprobar su pertenencia a la allowlist, sin acoplar dominio o casos de uso a HTTP.
- Reutilizar el principal autorizado en el registro de auditoría.
- Cubrir la autorización local con pruebas negativas y redacción.

**Non-Goals:**

- Cambiar el emisor, algoritmo, expiración o contenido del `token`.
- Usar `x-id-acceso` o el cifrado corporativo como sustituto de autorización.
- Autorizar por payload, `moduleId`, dirección IP o un valor JWT no aprobado.
- Cambiar documentos, índices, colecciones, retención o datos existentes.
- Implementar configuración del proxy o controles de red dentro de este repositorio.
- Verificar que el proxy elimine, autentique o inyecte headers, o bloquear la entrega por falta de esa evidencia.

## Decisions

### 1. Autenticar antes de leer la identidad

`AuditConsumerGuard` mantendrá la llamada a `ProxyAuthGuard` como primer paso. Sólo después de una autenticación exitosa inspeccionará el header `consumerId`. Esto conserva el `401` corporativo para credenciales inválidas y evita procesar identidades no autenticadas.

**Alternativa considerada:** middleware global que cree `request.user`. Se descarta porque duplicaría la validación del token, extendería el cambio fuera de `logbook` y podría crear una segunda interpretación del contrato corporativo.

### 2. Extraer el header en infraestructura y autorizar mediante el puerto existente

La capa HTTP leerá `consumerId` de la solicitud. El adaptador de autorización comprobará que el valor recibido pertenezca a `LOGBOOK_ALLOWED_CONSUMERS`; cualquier valor ausente o no incluido producirá `403`. El principal resultante conservará el shape `{ consumerId }`.

El contrato de aplicación dejará de aceptar un `authenticatedPrincipal: unknown` que nunca se construye y expresará la entrada confiable como un identificador de consumidor candidato. No se agregará una nueva jerarquía de archivos: el puerto permanecerá en `application/ports.ts` y la extracción/autorización en el guard existente.

**Alternativas consideradas:**

- Leer el header dentro del caso de uso: se descarta porque introduciría HTTP en aplicación.
- Autorizar directamente en el controller: se descarta porque permitiría divergencias entre rutas y ejecutaría presentación antes de resolver seguridad.
- Aceptar `sub` del JWT: se descarta porque no está aprobado como identidad de consumidor.

### 3. Aplicar el requisito a todo `LogbookController`

El guard de clase seguirá protegiendo consultas y registro, por lo que el mismo contrato se aplicará a:

- `POST /api/bitacora`
- `GET /api/bitacora/:idBitacora`
- `POST /interno/eventos-de-auditoria`

El controller documentará `consumerId` como header requerido. No se moverá la responsabilidad a decoradores por handler.

### 4. Redactar la identidad en observabilidad

El filtro de logging HTTP clasificará `consumerId` como sensible y lo excluirá explícitamente de headers registrados. Las respuestas y logs de autorización no incluirán su valor; sólo conservarán correlación, operación, status y latencia. No se registrará la allowlist.

### 5. Conservar configuración y persistencia

`LOGBOOK_ALLOWED_CONSUMERS` seguirá siendo una lista separada por comas y obligatoria fuera de memoria/pruebas. No se requiere una variable para el nombre del header: el contrato acordado es `consumerId`. La base `MonitoreoClientes` y la colección `bitacoraPortalDivisas` no cambian.

## Risks / Trade-offs

- **[El servicio confía en un header sin verificar el comportamiento del proxy]** → Riesgo aceptado con base en la confirmación corporativa; registrar la premisa en documentación sin convertirla en stopper.
- **[Clientes existentes no envían el nuevo header]** → Tratarlo como cambio incompatible, inventariar consumidores y coordinar la transición antes del cutover.
- **[Diferencia de formato en valores causa rechazos]** → Documentar los identificadores canónicos configurados en la allowlist.
- **[El valor se filtra en logs por configuraciones futuras]** → Probar redacción de request y errores, y mantener el valor fuera de mensajes estructurados.

## Migration Plan

1. Documentar que el comportamiento confirmado del proxy es una premisa aceptada y no un gate.
2. Actualizar `LOGBOOK_ALLOWED_CONSUMERS` con los identificadores aprobados.
3. Desplegar el servicio y verificar consumidores incluidos y no incluidos en la allowlist.
4. Monitorear tasas de `401/403`, latencia y correlación sin registrar identidades.

**Rollback:** revertir el routing o la versión del servicio a la versión anterior. El proxy puede continuar enviando `consumerId` porque la versión anterior lo ignora. No se borran eventos ni se revierten datos, ya que el cambio no modifica persistencia.
