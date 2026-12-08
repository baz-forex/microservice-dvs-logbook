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
El sistema SHALL obtener automáticamente `idCorrelacion` del contexto de la
solicitud y SHALL generar el identificador primario al persistir el evento. La
respuesta exitosa SHALL omitir `codigo`.

#### Scenario: Registro sin correlación en el body
- **WHEN** un consumidor autorizado envía un payload válido sin `idCorrelacion`
- **THEN** el evento SHALL conservar la correlación del contexto de la solicitud y la respuesta SHALL devolver HTTP 201 con el identificador generado y sin `codigo`

#### Scenario: Correlación enviada por el consumidor
- **WHEN** el payload contiene `idCorrelacion`
- **THEN** el sistema SHALL rechazar la propiedad no permitida con HTTP 400 y `400.Portal-Divisas-Configuraciones-Bitacora.400400`

#### Scenario: Identificador primario no enviado
- **WHEN** el payload válido no contiene `id`
- **THEN** el sistema SHALL permitir el registro, SHALL devolver el identificador generado por la persistencia y SHALL omitir `codigo`

### Requirement: Aplicar idempotencia por consumidor
El sistema SHALL tratar la combinación del consumidor autorizado y
`claveIdempotencia` como única para el registro interno y SHALL representar los
conflictos con el envelope de Bitácora.

#### Scenario: Primera clave de idempotencia
- **WHEN** un consumidor autorizado registra una `claveIdempotencia` no utilizada
- **THEN** el sistema SHALL persistir un único evento y responder HTTP 201 con su identificador sin `codigo`

#### Scenario: Clave repetida por el mismo consumidor
- **WHEN** el mismo consumidor autorizado reenvía una `claveIdempotencia` ya registrada
- **THEN** el sistema SHALL evitar una segunda escritura, responder HTTP 409 y usar `409.Portal-Divisas-Configuraciones-Bitacora.409409`

#### Scenario: Misma clave en consumidores distintos
- **WHEN** dos consumidores autorizados utilizan el mismo valor de `claveIdempotencia`
- **THEN** el sistema SHALL tratar sus registros como operaciones independientes y responder exitosamente sin `codigo`

### Requirement: Conservar la respuesta de registro
El sistema SHALL responder el registro exitoso con el envelope corporativo vigente y
el identificador hexadecimal del evento creado, sin exponer metadatos técnicos internos.
Las respuestas `2xx` SHALL omitir `codigo`.

#### Scenario: Registro exitoso
- **WHEN** la solicitud supera autenticación, autorización, validación e idempotencia
- **THEN** la respuesta SHALL conservar HTTP 201, contener únicamente el identificador público en `resultado` y omitir `codigo`

### Requirement: Errores públicos del registro interno

El sistema SHALL usar `detalle` en singular y códigos con el patrón
`<status>.Portal-Divisas-Configuraciones-Bitacora.<status><status>` para errores
de validación, autorización, conflicto y dependencia.

#### Scenario: Payload inválido
- **WHEN** el payload contiene un campo obligatorio ausente, una acción no soportada o contenido no permitido
- **THEN** el sistema responde HTTP 400 con `400.Portal-Divisas-Configuraciones-Bitacora.400400` y `detalle` seguro

#### Scenario: Consumidor no autorizado
- **WHEN** la credencial o el consumidor no tiene autorización
- **THEN** el sistema responde HTTP 401 o 403 con el código correspondiente y `detalle` sin información sensible

#### Scenario: Dependencia no disponible
- **WHEN** la persistencia o una dependencia requerida no está disponible
- **THEN** el sistema responde HTTP 500 o 503 con el código correspondiente y `detalle` público seguro

#### Scenario: Metadato técnico interno
- **WHEN** el sistema persiste información auxiliar para aplicar idempotencia
- **THEN** esa información SHALL NOT aparecer en la respuesta, logs, métricas ni trazas

### Requirement: Usar identificadores técnicos canónicos en el registro

El registro interno SHALL transportar la identidad técnica como `idConsumidor`
y la correlación como `idCorrelacion` en dominio, coordinación y persistencia.

#### Scenario: Registro con contexto canónico

- **WHEN** una solicitud autorizada registra un evento válido
- **THEN** el caso de uso SHALL construir el evento con `idConsumidor` e
  `idCorrelacion` obtenidos del contexto confiable

#### Scenario: Correlación legacy no aceptada en el contexto

- **WHEN** el contexto de registro contiene `correlationId` en lugar de
  `idCorrelacion`
- **THEN** el sistema SHALL rechazar el contexto y SHALL NOT persistir el
  evento

#### Scenario: Consumidor legacy no aceptado en el contexto

- **WHEN** el contexto de registro contiene `consumerId` en lugar de
  `idConsumidor`
- **THEN** el sistema SHALL rechazar el contexto y SHALL NOT persistir el
  evento

### Requirement: Aplicar idempotencia con el consumidor canónico

La combinación de `idConsumidor` y `claveIdempotencia` SHALL ser la única
referencia de idempotencia del registro interno.

#### Scenario: Primera clave de idempotencia

- **WHEN** un consumidor autorizado registra una `claveIdempotencia` no
  utilizada
- **THEN** el sistema SHALL persistir un único evento asociado con
  `idConsumidor`

#### Scenario: Clave repetida por el mismo consumidor

- **WHEN** el mismo `idConsumidor` reenvía una `claveIdempotencia` ya registrada
- **THEN** el sistema SHALL evitar una segunda escritura y responder HTTP 409

#### Scenario: Misma clave en consumidores distintos

- **WHEN** dos `idConsumidor` autorizados utilizan el mismo valor de
  `claveIdempotencia`
- **THEN** el sistema SHALL tratar sus registros como operaciones
  independientes
