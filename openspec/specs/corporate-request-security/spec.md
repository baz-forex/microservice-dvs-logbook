# corporate-request-security Specification

## Purpose

Define el contrato de seguridad previo a los controllers para autenticar el token corporativo, validar el acceso asociado y autorizar al consumidor técnico sin ejecutar lógica protegida después de un rechazo.

## Requirements

### Requirement: Autenticación corporativa obligatoria

Este microservicio SHALL autenticar mediante la credencial recibida en el header
de proxy configurado todas sus operaciones protegidas de Bitácora antes de
validar el acceso corporativo, autorizar al consumidor o ejecutar el
controller. El servicio de Catálogos es externo y queda fuera de este contrato.

#### Scenario: Token válido

- **WHEN** una solicitud protegida contiene un token aceptado por el mecanismo corporativo configurado
- **THEN** el sistema SHALL permitir que continúe la validación de
  `x-id-acceso`

#### Scenario: Token ausente

- **WHEN** una solicitud protegida no contiene el header de proxy configurado
- **THEN** el sistema SHALL responder `401`
- **AND** SHALL NOT validar `x-id-acceso`
- **AND** SHALL NOT ejecutar el controller ni su caso de uso

#### Scenario: Token inválido

- **WHEN** una solicitud protegida contiene un token malformado, no verificable o firmado con una llave no autorizada
- **THEN** el sistema SHALL responder `401`
- **AND** SHALL NOT validar `x-id-acceso`
- **AND** SHALL NOT ejecutar el controller ni su caso de uso

### Requirement: Validación corporativa de acceso

Este microservicio SHALL validar `x-id-acceso` mediante el servicio corporativo
de seguridad después de autenticar el token y antes de autorizar al consumidor
o ejecutar cualquier operación protegida de Bitácora.

#### Scenario: Identificador de acceso válido

- **WHEN** una solicitud autenticada contiene un `x-id-acceso` vigente y el servicio corporativo devuelve el material esperado
- **THEN** el sistema SHALL permitir que continúen los controles restantes

#### Scenario: Identificador de acceso ausente

- **WHEN** una solicitud autenticada no contiene `x-id-acceso`
- **THEN** el sistema SHALL responder `401`
- **AND** SHALL NOT autorizar al consumidor
- **AND** SHALL NOT ejecutar el controller ni su caso de uso

#### Scenario: Identificador de acceso rechazado

- **WHEN** una solicitud autenticada contiene un `x-id-acceso` que el servicio corporativo rechaza
- **THEN** el sistema SHALL responder `401`
- **AND** SHALL NOT autorizar al consumidor
- **AND** SHALL NOT ejecutar el controller ni su caso de uso

#### Scenario: Servicio de seguridad no disponible

- **WHEN** la validación de `x-id-acceso` falla por timeout, conectividad o respuesta no exitosa del servicio corporativo
- **THEN** el sistema SHALL rechazar la solicitud sin hacer bypass
- **AND** SHALL NOT autorizar al consumidor
- **AND** SHALL NOT ejecutar el controller ni su caso de uso

### Requirement: Documentación OpenAPI de seguridad corporativa

El contrato OpenAPI de las operaciones de Bitácora MUST declarar como headers
requeridos el token de proxy configurado, `x-id-acceso` y `x-id-consumidor`,
además de declarar `x-id-correlacion` como header opcional de correlación en
cada operación bajo `/interno/eventos-de-auditoria`, sin exponer valores de
credenciales. Los headers corporativos SHALL aparecer como parámetros en cada
operación, además de conservar sus esquemas de seguridad.

#### Scenario: Headers visibles en todas las operaciones

- **WHEN** se genera el documento OpenAPI de `LogbookController`
- **THEN** cada operación bajo `/interno/eventos-de-auditoria` SHALL declarar
  como parámetros requeridos el header de proxy configurado, `x-id-acceso` y
  `x-id-consumidor`
- **AND** SHALL declarar `x-id-correlacion` como parámetro opcional
- **AND** SHALL conservar los requisitos de seguridad para el token de proxy configurado y `x-id-acceso`

#### Scenario: Cobertura de endpoints de auditoría

- **WHEN** se revisan las operaciones documentadas bajo
  `/interno/eventos-de-auditoria`
- **THEN** `POST` base, `preparar`, `confirmar`, `cancelar`,
  `reconciliacion` y `GET` por `claveIdempotencia` SHALL mostrar
  `x-id-correlacion` como header opcional

#### Scenario: Nombres configurables

- **WHEN** la configuración cambia los nombres de los headers corporativos
- **THEN** el documento OpenAPI SHALL usar los nombres configurados en los parámetros de header y esquemas de seguridad correspondientes
- **AND** SHALL NOT fijar nombres ni valores de credenciales en el código

### Requirement: Autorización posterior del consumidor de Bitácora

El sistema SHALL autorizar `x-id-consumidor` contra la allowlist de Bitácora
únicamente dentro de una solicitud autenticada, sin duplicar la autenticación
corporativa.

#### Scenario: Consumidor permitido

- **WHEN** una solicitud de Bitácora supera la autenticación corporativa y
  contiene un `x-id-consumidor` permitido
- **THEN** el sistema SHALL construir el principal técnico con `idConsumidor` y
  permitir que continúe la operación

#### Scenario: Consumidor ausente o no permitido

- **WHEN** una solicitud de Bitácora supera la autenticación corporativa pero no
  contiene un `x-id-consumidor` permitido
- **THEN** el sistema SHALL responder `403`
- **AND** SHALL NOT consultar ni persistir eventos de Bitácora

#### Scenario: Token rechazado antes de confiar en consumerId

- **WHEN** una solicitud de Bitácora contiene un token ausente o inválido y
  cualquier valor en `x-id-consumidor`
- **THEN** el sistema SHALL responder `401`
- **AND** SHALL NOT leer ni autorizar el valor de `x-id-consumidor`

### Requirement: Compatibilidad del contrato Portal-Divisas-Configuraciones-Bitacora

El sistema MUST conservar las rutas, métodos, estados HTTP, autenticación,
autorización y transformaciones de cifrado vigentes de Bitácora, actualizando
únicamente su envelope público al contrato
`Portal-Divisas-Configuraciones-Bitacora`. La política SHALL usar `AES_GCM`
para requests funcionales y `RSA_OAEP` para responses funcionales.

#### Scenario: Solicitud válida de Bitácora

- **WHEN** una operación de Bitácora supera ambos controles corporativos y la autorización de consumidor
- **THEN** el sistema SHALL conservar su payload y status HTTP
- **AND** SHALL desencriptar los campos funcionales de request con `AES_GCM`
- **AND** SHALL omitir `codigo` en respuestas `2xx`
- **AND** SHALL cifrar sólo el `resultado` funcional con `RSA_OAEP`

#### Scenario: Rechazo previo al cifrado

- **WHEN** falla el token, `x-id-acceso` o `x-id-consumidor`
- **THEN** el sistema responde `401` o `403` conforme al contrato vigente
- **AND** SHALL NOT desencriptar el payload ni ejecutar el caso de uso

### Requirement: Mantener la frontera corporativa antes del cifrado

La transformación criptográfica de una operación protegida SHALL ocurrir únicamente después de autenticación, validación de acceso y autorización del consumidor.

#### Scenario: Rechazo previo a la transformación

- **WHEN** falla el token, `x-id-acceso` o `x-id-consumidor`
- **THEN** el servicio SHALL responder 401 o 403 conforme al contrato vigente
- **AND** SHALL NOT desencriptar el payload ni ejecutar el caso de uso

#### Scenario: Solicitud autorizada

- **WHEN** una solicitud supera autenticación, acceso y autorización
- **THEN** el servicio SHALL aplicar la política criptográfica de la operación antes de la validación funcional y ejecución del handler

### Requirement: Delegar la transformación al contrato criptográfico corporativo

Logbook SHALL utilizar el contrato corporativo de cifrado con la metadata de la operación y SHALL evitar una política paralela que pueda omitir campos declarados o transformar el envelope.

#### Scenario: Campo declarado en la política

- **WHEN** una propiedad del request está declarada como protegida para la operación y contiene material válido
- **THEN** SHALL ser procesada por la integración criptográfica corporativa
- **AND** el handler SHALL recibir su valor funcional

#### Scenario: Envelope público

- **WHEN** una respuesta contiene envelope corporativo y datos funcionales
- **THEN** el envelope SHALL permanecer legible
- **AND** sólo los datos funcionales declarados SHALL ser transformados

### Requirement: Respuesta exitosa protegida

Las respuestas exitosas de Bitácora SHALL proteger los datos funcionales con
`RSA_OAEP` sin transformar los campos públicos del envelope.

#### Scenario: Response envuelto antes de la transformación

- **WHEN** un handler produce un resultado funcional sin envelope
- **THEN** la frontera de cifrado SHALL construir o recibir el envelope antes de aplicar la política de response
- **AND** SHALL cifrar el resultado antes de su publicación HTTP

#### Scenario: Envelope público legible

- **WHEN** una respuesta contiene `codigo`, `mensaje`, `folio`, `info`, `detalle`, status HTTP o correlación
- **THEN** esos valores SHALL permanecer legibles
- **AND** SHALL NOT recibir metadata de `RSA_OAEP`

### Requirement: Rechazo corporativo con envelope de Bitácora

El sistema SHALL representar los rechazos 401 y 403 de Bitácora con códigos
específicos del servicio, sin revelar credenciales, headers ni causas internas.

#### Scenario: Autenticación rechazada

- **WHEN** el proxy rechaza la credencial de una operación de Bitácora
- **THEN** el sistema responde HTTP 401 con `401.Portal-Divisas-Configuraciones-Bitacora.401401`, `info` y `x-codigo` consistentes, además de `detalle` público seguro

#### Scenario: Autorización rechazada

- **WHEN** la autenticación es válida pero el acceso o consumidor no está autorizado
- **THEN** el sistema responde HTTP 403 con `403.Portal-Divisas-Configuraciones-Bitacora.403403`, `info` y `x-codigo` consistentes, sin ejecutar el caso de uso

#### Scenario: Respuesta exitosa protegida

- **WHEN** una operación protegida de Bitácora supera autenticación y autorización
- **THEN** la respuesta HTTP 200 o 201 omite la propiedad `codigo` y no expone valores de seguridad

### Requirement: Confidencialidad de seguridad

El sistema MUST NOT registrar valores de token, `x-id-acceso`,
`x-id-consumidor`, `idConsumidor`, credenciales, material criptográfico,
cuerpos completos ni PII innecesaria durante la autenticación o el rechazo.

#### Scenario: Solicitud autorizada

- **WHEN** una solicitud protegida termina exitosamente
- **THEN** la telemetría SHALL contener sólo correlación, operación, estado y latencia permitidos

#### Scenario: Solicitud rechazada

- **WHEN** una solicitud falla en autenticación, validación de acceso o autorización
- **THEN** la respuesta y la telemetría SHALL omitir valores sensibles y causas internas

### Requirement: Aplicar headers canónicos a la coordinación

El sistema SHALL requerir `token`, `x-id-acceso` y `x-id-consumidor` en las rutas nuevas; `x-id-correlacion`, `x-id-solicitud` y `x-id-traza` serán headers de trazabilidad opcionales.

#### Scenario: Headers completos
- **WHEN** una solicitud de coordinación contiene los headers corporativos válidos y `Content-Type: application/json` en POST
- **THEN** el sistema continúa la autenticación, autorización y validación del payload

#### Scenario: Correlación ausente
- **WHEN** una solicitud autorizada no contiene `x-id-correlacion`
- **THEN** el sistema genera una correlación, la usa en el envelope y no la utiliza como clave de idempotencia

#### Scenario: Headers de diagnóstico
- **WHEN** una solicitud contiene `x-id-solicitud` o `x-id-traza`
- **THEN** el sistema los conserva como metadatos correlacionables y no los confunde con `idCorrelacion` ni con `claveIdempotencia`

### Requirement: Mantener el envelope de seguridad

El sistema SHALL responder los rechazos de coordinación con el envelope y códigos públicos de Bitácora, sin revelar causas internas.

#### Scenario: Autenticación fallida
- **WHEN** falta o es inválido `token` o `x-id-acceso`
- **THEN** el sistema responde `401` con `AUTHENTICATION_FAILED`, no ejecuta el caso de uso y no consulta persistencia

#### Scenario: Consumidor no autorizado
- **WHEN** falta, no es confiable o no está permitido `x-id-consumidor`
- **THEN** el sistema responde `403` con `CONSUMER_NOT_AUTHORIZED`, sin revelar si existe la clave solicitada

#### Scenario: Error de coordinación
- **WHEN** la operación produce `400`, `404`, `409`, `410`, `500` o `503`
- **THEN** la respuesta conserva `codigo`, `mensaje` y `folio`, y usa un `detalles` seguro sin headers, credenciales o documentos completos

### Requirement: Redactar la telemetría de coordinación

El sistema MUST NOT registrar valores de `token`, `x-id-acceso`, `x-id-consumidor`, cookies, JWT, cuerpos completos, huellas reversibles o PII innecesaria.

#### Scenario: Operación coordinada observada
- **WHEN** una preparación, transición, consulta o reconciliación termina
- **THEN** logs, métricas y trazas contienen sólo metadatos correlacionables y dimensiones controladas

#### Scenario: Rechazo de seguridad observado
- **WHEN** una solicitud falla en autenticación o autorización
- **THEN** la respuesta y telemetría omiten valores de headers y causas internas
