# Proposal

## Why

El endpoint `POST /interno/eventos-de-auditoria` todavía utiliza nombres de
propiedades distintos al contrato requerido y obliga al consumidor a enviar el
identificador primario y la correlación. Esto dificulta la interoperabilidad,
permite que la correlación sea inconsistente y conserva una identidad de
evento derivada del consumidor técnico en lugar de los datos funcionales
enviados por el microservicio.

## What Changes

- **BREAKING** Cambiar el payload del registro interno para usar
  `claveIdempotencia`, `idUsuario`, `idModulo`, `tipoAccion`, `descripcion`,
  `datosAnteriores` y `datosActuales`.
- **BREAKING** Eliminar `id`, `moduleId`, `action`, `description`,
  `previousState` y `currentState` del contrato de entrada.
- Aceptar `idUsuario` como dato confiable del payload; `consumerId` continuará
  utilizándose exclusivamente para autenticar y autorizar al consumidor.
- Asignar `idCorrelacion` automáticamente mediante `correlator.getId()` y
  rechazarlo si llega en el body.
- Generar `_id` automáticamente al insertar en MongoDB/DocumentDB y devolver
  su representación hexadecimal en la respuesta.
- Conservar la idempotencia mediante `claveIdempotencia`, con unicidad por
  `consumerId + claveIdempotencia` y respuesta `409` ante duplicados.
- Persistir `consumerId` sólo como metadato técnico interno para soportar la
  restricción de unicidad; no exponerlo en respuestas ni usarlo como
  `idUsuario`.
- Mantener las validaciones de acciones, límites de texto/documentos,
  protección contra operadores NoSQL, envelope HTTP y respuestas corporativas.
- Actualizar pruebas, documentación de contrato, seguridad, persistencia y
  Swagger sin alterar el bounded context de `catalogs`.

## Capabilities

### New Capabilities

- `logbook-internal-audit-registration`: Contrato de payload, generación de
  identificadores y correlación, persistencia e idempotencia del registro
  servicio-a-servicio.

### Modified Capabilities

- `logbook-consumer-authorization`: La autorización continúa basándose en
  `consumerId`, pero la identidad funcional `idUsuario` del evento se obtiene
  del payload y no se sustituye por el consumidor técnico.

## Impact

- **Presentación:** DTO, controlador, Swagger y mapeo de nombres externos a
  modelos internos.
- **Dominio y aplicación:** identidad del evento, comando de registro,
  correlación y resultado de persistencia generado por infraestructura.
- **Persistencia:** documento de auditoría, metadato técnico `consumerId` e
  índice único compuesto para idempotencia.
- **Seguridad:** actualización de la regla que actualmente prohíbe la
  identidad desde el payload; `consumerId` seguirá protegido y no se
  registrará en telemetría.
- **Pruebas y documentación:** validación, HTTP, mappers, persistencia,
  duplicados, correlación automática y contrato `Portal-Divisas`.
- **Compatibilidad:** los consumidores deben migrar al nuevo payload; no se
  contempla compatibilidad simultánea con los nombres retirados.
