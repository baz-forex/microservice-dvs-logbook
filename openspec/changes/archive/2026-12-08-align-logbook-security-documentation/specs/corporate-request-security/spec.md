# Spec Delta

## ADDED Requirements

### Requirement: Documentación OpenAPI de seguridad corporativa

El contrato OpenAPI de las operaciones de Bitácora MUST declarar como headers
requeridos el token de proxy configurado, `x-id-acceso` y
`x-id-consumidor`, sin exponer sus valores.

#### Scenario: Headers visibles en todas las operaciones

- **WHEN** se genera el documento OpenAPI de `LogbookController`
- **THEN** cada operación de Bitácora SHALL incluir los requisitos de seguridad
  para el token de proxy configurado y `x-id-acceso`
- **AND** SHALL conservar `x-id-consumidor` como header requerido

#### Scenario: Nombres configurables

- **WHEN** la configuración cambia los nombres de los headers corporativos
- **THEN** el documento OpenAPI SHALL usar los nombres configurados
- **AND** SHALL NOT fijar nombres o valores de credenciales en el código

## MODIFIED Requirements

### Requirement: Autenticación corporativa obligatoria

Este microservicio SHALL autenticar mediante la credencial recibida en el
header de proxy configurado todas sus operaciones protegidas de Bitácora antes
de validar el acceso corporativo, autorizar al consumidor o ejecutar el
controller. Catálogos es un servicio externo y no forma parte de este cambio.

#### Scenario: Token válido

- **WHEN** una solicitud protegida contiene un token aceptado por el mecanismo
  corporativo configurado
- **THEN** el sistema SHALL permitir que continúe la validación de
  `x-id-acceso`

#### Scenario: Token ausente

- **WHEN** una solicitud protegida no contiene el header de proxy configurado
- **THEN** el sistema SHALL responder `401`
- **AND** SHALL NOT validar `x-id-acceso`
- **AND** SHALL NOT ejecutar el controller ni su caso de uso

#### Scenario: Token inválido

- **WHEN** una solicitud protegida contiene un token malformado, no verificable
  o firmado con una llave no autorizada
- **THEN** el sistema SHALL responder `401`
- **AND** SHALL NOT validar `x-id-acceso`
- **AND** SHALL NOT ejecutar el controller ni su caso de uso

### Requirement: Validación corporativa de acceso

Este microservicio SHALL validar `x-id-acceso` mediante el servicio corporativo
de seguridad después de autenticar el token y antes de autorizar al consumidor
o ejecutar cualquier operación protegida de Bitácora.

#### Scenario: Identificador de acceso válido

- **WHEN** una solicitud autenticada contiene un `x-id-acceso` vigente y el
  servicio corporativo devuelve el material esperado
- **THEN** el sistema SHALL permitir que continúen los controles restantes

#### Scenario: Identificador de acceso ausente

- **WHEN** una solicitud autenticada no contiene `x-id-acceso`
- **THEN** el sistema SHALL responder `401`
- **AND** SHALL NOT autorizar al consumidor
- **AND** SHALL NOT ejecutar el controller ni su caso de uso

#### Scenario: Identificador de acceso rechazado

- **WHEN** una solicitud autenticada contiene un `x-id-acceso` que el servicio
  corporativo rechaza
- **THEN** el sistema SHALL responder `401`
- **AND** SHALL NOT autorizar al consumidor
- **AND** SHALL NOT ejecutar el controller ni su caso de uso

#### Scenario: Servicio de seguridad no disponible

- **WHEN** la validación de `x-id-acceso` falla por timeout, conectividad o
  respuesta no exitosa del servicio corporativo
- **THEN** el sistema SHALL rechazar la solicitud sin hacer bypass
- **AND** SHALL NOT autorizar al consumidor
- **AND** SHALL NOT ejecutar el controller ni su caso de uso
