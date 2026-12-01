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
El servicio SHALL construir el principal autorizado con el `consumerId` validado y SHALL usar esa identidad técnica al registrar un evento, sin aceptar una identidad sustituta desde el payload.

#### Scenario: Registro autorizado
- **WHEN** un consumidor autorizado registra un evento válido
- **THEN** el evento SHALL asociarse con el `consumerId` validado

#### Scenario: Intento de suplantación en payload
- **WHEN** un consumidor autorizado envía campos de identidad no permitidos en el payload
- **THEN** el servicio SHALL rechazar la petición conforme a la validación de entrada
- **AND** SHALL NOT sustituir la identidad derivada del header

### Requirement: Protección del header en observabilidad
El servicio MUST NOT registrar el valor de `consumerId`, `token`, `x-id-acceso` ni cuerpos completos en logs, métricas o trazas.

#### Scenario: Solicitud autorizada
- **WHEN** una operación de Bitácora termina exitosamente
- **THEN** la telemetría SHALL conservar únicamente metadatos permitidos como operación, estado, latencia y correlación

#### Scenario: Rechazo de autorización
- **WHEN** una operación es rechazada con `401` o `403`
- **THEN** la telemetría SHALL omitir los valores de los headers y cualquier dato sensible
