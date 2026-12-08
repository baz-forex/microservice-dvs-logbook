# Spec Delta

## MODIFIED Requirements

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

### Requirement: Confidencialidad de seguridad

El sistema MUST NOT registrar valores de token, `x-id-acceso`,
`x-id-consumidor`, `idConsumidor`, credenciales, material criptográfico,
cuerpos completos ni PII innecesaria durante la autenticación o el rechazo.

#### Scenario: Solicitud autorizada

- **WHEN** una solicitud protegida termina exitosamente
- **THEN** la telemetría SHALL contener sólo correlación, operación, estado y
  latencia permitidos

#### Scenario: Solicitud rechazada

- **WHEN** una solicitud falla en autenticación, validación de acceso o
  autorización
- **THEN** la respuesta y la telemetría SHALL omitir valores sensibles y causas
  internas
