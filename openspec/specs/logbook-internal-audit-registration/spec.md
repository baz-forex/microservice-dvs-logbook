# logbook-internal-audit-registration Specification

## Purpose

Define el registro interno de eventos de auditoría con un payload funcional en
español, identificadores generados por el servicio, correlación automática e
idempotencia estable por consumidor autorizado.

## Requirements

### Requirement: Aceptar el payload funcional del registro interno
El sistema SHALL aceptar los campos `claveIdempotencia`, `idUsuario`,
`idModulo`, `tipoAccion` y `descripcion`; `nombre`, `apellidoPaterno`,
`apellidoMaterno`, `datosAnteriores` y `datosActuales` SHALL ser opcionales.

#### Scenario: Payload válido con datos de identidad y detalle
- **WHEN** un consumidor autorizado envía el payload con los nombres funcionales y documentos anterior/actual
- **THEN** el sistema SHALL mapearlos al evento de auditoría y persistir sus valores validados

#### Scenario: Campo legacy retirado
- **WHEN** el payload contiene `moduleId`, `action`, `description`, `previousState`, `currentState` o `id`
- **THEN** el sistema SHALL rechazar la solicitud con HTTP 400

### Requirement: Validar el contenido del evento
El sistema SHALL rechazar campos obligatorios ausentes, acciones no soportadas,
textos fuera de límite y documentos con contenido no permitido antes de persistir.
`datosAnteriores` y `datosActuales` SHALL aceptar cualquier documento JSON
estructurado válido, sin imponer un esquema de negocio específico por módulo o
acción.

#### Scenario: Campo obligatorio ausente
- **WHEN** el payload no contiene `claveIdempotencia`, `idUsuario`, `idModulo`, `tipoAccion` o `descripcion`
- **THEN** el sistema SHALL responder HTTP 400 y no SHALL crear un evento

#### Scenario: Acción no soportada
- **WHEN** `tipoAccion` no es `CONSULTAR`, `REGISTRAR`, `EDITAR` o `ELIMINAR`
- **THEN** el sistema SHALL responder HTTP 400 y no SHALL persistir el payload

#### Scenario: Documento con operador no permitido
- **WHEN** `datosAnteriores` o `datosActuales` contiene una clave interpretable como operador NoSQL
- **THEN** el sistema SHALL responder HTTP 400 y no SHALL enviar el documento a persistencia

#### Scenario: Documento de negocio no tipado
- **WHEN** `datosAnteriores` o `datosActuales` contiene propiedades de negocio arbitrarias dentro de los límites estructurales y de seguridad
- **THEN** el sistema SHALL aceptar y persistir el documento sin exigir una lista fija de propiedades

### Requirement: Generar correlación e identificador del evento
El sistema SHALL obtener automáticamente `correlationId` del contexto de la
solicitud y SHALL generar el identificador primario al persistir el evento.

#### Scenario: Registro sin correlación en el body
- **WHEN** un consumidor autorizado envía un payload válido sin `correlationId`
- **THEN** el evento SHALL conservar la correlación del contexto de la solicitud y la respuesta SHALL devolver HTTP 201 con el identificador generado

#### Scenario: Correlación enviada por el consumidor
- **WHEN** el payload contiene `correlationId`
- **THEN** el sistema SHALL rechazar la propiedad no permitida con HTTP 400

#### Scenario: Identificador primario no enviado
- **WHEN** el payload válido no contiene `id`
- **THEN** el sistema SHALL permitir el registro y SHALL devolver el identificador generado por la persistencia

### Requirement: Aplicar idempotencia por consumidor
El sistema SHALL tratar la combinación del consumidor autorizado y
`claveIdempotencia` como única para el registro interno.

#### Scenario: Primera clave de idempotencia
- **WHEN** un consumidor autorizado registra una `claveIdempotencia` no utilizada
- **THEN** el sistema SHALL persistir un único evento y responder HTTP 201 con su identificador

#### Scenario: Clave repetida por el mismo consumidor
- **WHEN** el mismo consumidor autorizado reenvía una `claveIdempotencia` ya registrada
- **THEN** el sistema SHALL evitar una segunda escritura y responder HTTP 409

#### Scenario: Misma clave en consumidores distintos
- **WHEN** dos consumidores autorizados utilizan el mismo valor de `claveIdempotencia`
- **THEN** el sistema SHALL tratar sus registros como operaciones independientes

### Requirement: Conservar la respuesta de registro
El sistema SHALL responder el registro exitoso con el envelope corporativo vigente y
el identificador hexadecimal del evento creado, sin exponer metadatos técnicos internos.

#### Scenario: Registro exitoso
- **WHEN** la solicitud supera autenticación, autorización, validación e idempotencia
- **THEN** la respuesta SHALL conservar HTTP 201 y contener únicamente el identificador público del evento en su resultado

#### Scenario: Metadato técnico interno
- **WHEN** el sistema persiste información auxiliar para aplicar idempotencia
- **THEN** esa información SHALL NOT aparecer en la respuesta, logs, métricas ni trazas
