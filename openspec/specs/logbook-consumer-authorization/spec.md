# logbook-consumer-authorization Specification

## Purpose

Define cómo Bitácora autentica mediante el proxy corporativo y autoriza a cada consumidor usando una identidad inyectada de forma confiable y una allowlist local.

## Requirements

### Requirement: Autenticación previa a la identidad del consumidor
El servicio SHALL validar la credencial configurada en el header `token` antes de leer o utilizar `consumerId` para cualquier operación de Bitácora.

#### Scenario: Credencial válida
- **WHEN** una solicitud contiene un `token` válido
- **THEN** el servicio SHALL continuar con la validación de `consumerId`

#### Scenario: Credencial ausente o inválida
- **WHEN** una solicitud no contiene un `token` válido
- **THEN** el servicio SHALL responder `401`
- **AND** SHALL ignorar cualquier valor enviado en `consumerId`
- **AND** SHALL evitar consultas y escrituras de Bitácora

### Requirement: Identidad confiable mediante header
El servicio SHALL obtener `consumerId` del header inyectado por el proxy para las operaciones de consulta y registro de Bitácora.

#### Scenario: Header presente
- **WHEN** una solicitud autenticada contiene `consumerId`
- **THEN** el servicio SHALL usar su valor como identidad candidata

#### Scenario: Header ausente
- **WHEN** una solicitud autenticada no contiene `consumerId`
- **THEN** el servicio SHALL tratarla como un consumidor no permitido

### Requirement: Autorización por allowlist
El servicio SHALL autorizar `consumerId` únicamente cuando su valor corresponda a un elemento de `LOGBOOK_ALLOWED_CONSUMERS`.

#### Scenario: Consumidor permitido
- **WHEN** una solicitud autenticada contiene un `consumerId` incluido en la allowlist
- **THEN** el servicio SHALL permitir que la operación de Bitácora continúe

#### Scenario: Consumidor no permitido
- **WHEN** una solicitud autenticada no presenta un `consumerId` incluido en la allowlist
- **THEN** el servicio SHALL responder `403`
- **AND** SHALL evitar consultas y escrituras de Bitácora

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

### Requirement: Protección del header en observabilidad
El servicio MUST NOT registrar el valor de `consumerId`, `token`, `x-id-acceso` ni cuerpos completos en logs, métricas o trazas.

#### Scenario: Solicitud autorizada
- **WHEN** una operación de Bitácora termina exitosamente
- **THEN** la telemetría SHALL conservar únicamente metadatos permitidos como operación, estado, latencia y correlación

#### Scenario: Rechazo de autorización
- **WHEN** una operación es rechazada con `401` o `403`
- **THEN** la telemetría SHALL omitir los valores de los headers y cualquier dato sensible
