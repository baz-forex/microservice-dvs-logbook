# Spec Delta

## MODIFIED Requirements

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

El sistema SHALL responder el registro exitoso con el envelope corporativo de
Bitácora, el identificador hexadecimal del evento creado y sin exponer
metadatos técnicos internos. Las respuestas `2xx` SHALL omitir `codigo`.

#### Scenario: Registro exitoso
- **WHEN** la solicitud supera autenticación, autorización, validación e idempotencia
- **THEN** la respuesta SHALL conservar HTTP 201, contener únicamente el identificador público en `resultado` y omitir `codigo`

#### Scenario: Metadato técnico interno
- **WHEN** el sistema persiste información auxiliar para aplicar idempotencia
- **THEN** esa información SHALL NOT aparecer en la respuesta, logs, métricas ni trazas

## ADDED Requirements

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
