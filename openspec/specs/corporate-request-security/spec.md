# corporate-request-security Specification

## Purpose

Define el contrato de seguridad previo a los controllers para autenticar el token corporativo, validar el acceso asociado y autorizar al consumidor técnico sin ejecutar lógica protegida después de un rechazo.

## Requirements

### Requirement: Autenticación corporativa obligatoria

El sistema SHALL autenticar mediante la credencial recibida en el header de proxy configurado todas las operaciones protegidas de Catálogos y Bitácora antes de ejecutar el controller.

#### Scenario: Token válido

- **WHEN** una solicitud protegida contiene un token aceptado por el mecanismo corporativo configurado
- **THEN** el sistema SHALL permitir que continúe con los controles de seguridad restantes

#### Scenario: Token ausente

- **WHEN** una solicitud protegida no contiene el header de proxy configurado
- **THEN** el sistema SHALL responder `401`
- **AND** SHALL NOT ejecutar el controller ni su caso de uso

#### Scenario: Token inválido

- **WHEN** una solicitud protegida contiene un token malformado, no verificable o firmado con una llave no autorizada
- **THEN** el sistema SHALL responder `401`
- **AND** SHALL NOT ejecutar el controller ni su caso de uso

### Requirement: Validación corporativa de acceso

El sistema SHALL validar `x-id-acceso` mediante el servicio corporativo de seguridad antes de ejecutar cualquier operación protegida de Catálogos o Bitácora.

#### Scenario: Identificador de acceso válido

- **WHEN** una solicitud autenticada contiene un `x-id-acceso` vigente y el servicio corporativo devuelve el material esperado
- **THEN** el sistema SHALL permitir que continúen los controles restantes

#### Scenario: Identificador de acceso ausente

- **WHEN** una solicitud autenticada no contiene `x-id-acceso`
- **THEN** el sistema SHALL responder `401`
- **AND** SHALL NOT ejecutar el controller ni su caso de uso

#### Scenario: Identificador de acceso rechazado

- **WHEN** una solicitud autenticada contiene un `x-id-acceso` que el servicio corporativo rechaza
- **THEN** el sistema SHALL responder `401`
- **AND** SHALL NOT ejecutar el controller ni su caso de uso

#### Scenario: Servicio de seguridad no disponible

- **WHEN** la validación de `x-id-acceso` falla por timeout, conectividad o respuesta no exitosa del servicio corporativo
- **THEN** el sistema SHALL rechazar la solicitud sin hacer bypass
- **AND** SHALL NOT ejecutar el controller ni su caso de uso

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
únicamente su envelope público al contrato `Portal-Divisas-Configuraciones-Bitacora`.

#### Scenario: Solicitud válida de Catálogos

- **WHEN** una operación de Catálogos supera ambos controles corporativos
- **THEN** el sistema SHALL conservar el método, ruta, status y respuesta definidos por su contrato vigente

#### Scenario: Solicitud válida de Bitácora

- **WHEN** una operación de Bitácora supera ambos controles corporativos y la autorización de consumidor
- **THEN** el sistema SHALL conservar su payload y status HTTP, omitir `codigo` en respuestas `2xx` y usar `detalle` singular en los errores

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
