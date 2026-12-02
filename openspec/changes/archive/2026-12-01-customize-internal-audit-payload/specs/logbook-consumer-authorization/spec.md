# Spec Delta

## MODIFIED Requirements

### Requirement: Propagación de identidad técnica
El servicio SHALL construir el principal autorizado con el `consumerId`
validado y SHALL usarlo para autorizar la operación y delimitar la
idempotencia, mientras la identidad funcional `idUsuario` del evento SHALL
obtenerse del payload validado.

#### Scenario: Registro autorizado
- **WHEN** un consumidor autorizado registra un evento válido con `idUsuario`
- **THEN** el evento SHALL asociarse con el `idUsuario` recibido y la idempotencia SHALL considerar el `consumerId` validado

#### Scenario: ConsumerId no sustituye al usuario funcional
- **WHEN** un consumidor autorizado envía un `idUsuario` diferente de su `consumerId`
- **THEN** el servicio SHALL conservar el `idUsuario` del payload y SHALL NOT reemplazarlo con el `consumerId`

#### Scenario: IdUsuario ausente
- **WHEN** un consumidor autorizado registra un evento sin `idUsuario`
- **THEN** el servicio SHALL rechazar la solicitud conforme a la validación de entrada y SHALL NOT persistir el evento

#### Scenario: ConsumerId no autorizado
- **WHEN** una solicitud contiene un `idUsuario` válido pero el `consumerId` está ausente o no pertenece a la allowlist
- **THEN** el servicio SHALL responder `403` y SHALL NOT resolver ni persistir el evento

#### Scenario: Intento de suplantación en payload
- **WHEN** un consumidor autorizado envía campos de identidad distintos de `idUsuario`, `nombre`, `apellidoPaterno` o `apellidoMaterno`
- **THEN** el servicio SHALL rechazar la petición conforme a la validación de entrada y SHALL NOT sustituir la identidad funcional del payload
