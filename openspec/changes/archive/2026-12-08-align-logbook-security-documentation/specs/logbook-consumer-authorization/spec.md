# Spec Delta

## MODIFIED Requirements

### Requirement: Autenticación previa a la identidad del consumidor

El servicio SHALL validar la credencial configurada en el header `token` y el
`x-id-acceso` corporativo antes de leer o utilizar `x-id-consumidor` para
cualquier operación de Bitácora.

#### Scenario: Credencial válida

- **WHEN** una solicitud contiene un `token` válido y un `x-id-acceso` aceptado
- **THEN** el servicio SHALL continuar con la validación de
  `x-id-consumidor`

#### Scenario: Credencial ausente o inválida

- **WHEN** una solicitud no contiene un `token` válido
- **THEN** el servicio SHALL responder `401`
- **AND** SHALL ignorar cualquier valor enviado en `x-id-consumidor`
- **AND** SHALL evitar consultas y escrituras de Bitácora

#### Scenario: Identificador de acceso ausente o inválido

- **WHEN** una solicitud tiene un token válido pero el `x-id-acceso` está
  ausente, es rechazado o no puede validarse
- **THEN** el servicio SHALL responder `401`
- **AND** SHALL ignorar cualquier valor enviado en `x-id-consumidor`
- **AND** SHALL evitar consultas y escrituras de Bitácora
