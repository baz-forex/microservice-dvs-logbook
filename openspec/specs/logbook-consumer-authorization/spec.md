# logbook-consumer-authorization Specification

## Purpose

Define cómo Bitácora autentica mediante el proxy corporativo y autoriza a cada consumidor usando una identidad inyectada de forma confiable y una allowlist local.

## Requirements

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

### Requirement: Identidad confiable mediante header
El servicio SHALL obtener `idConsumidor` únicamente del header canónico
`x-id-consumidor` inyectado por el proxy para las operaciones de Bitácora.

#### Scenario: Header presente
- **WHEN** una solicitud autenticada contiene `x-id-consumidor`
- **THEN** el servicio SHALL usar su valor como identidad candidata

#### Scenario: Header legacy enviado

- **WHEN** una solicitud autenticada contiene `consumerId` pero no contiene
  `x-id-consumidor`
- **THEN** el servicio SHALL tratarla como una solicitud sin consumidor
  autorizado

#### Scenario: Header ausente
- **WHEN** una solicitud autenticada no contiene `x-id-consumidor`
- **THEN** el servicio SHALL tratarla como un consumidor no permitido

### Requirement: Autorización por allowlist
El servicio SHALL autorizar `idConsumidor` únicamente cuando su valor
corresponda a un elemento de `LOGBOOK_ALLOWED_CONSUMERS`.

#### Scenario: Consumidor permitido
- **WHEN** una solicitud autenticada contiene un `x-id-consumidor` incluido en
  la allowlist
- **THEN** el servicio SHALL permitir que la operación de Bitácora continúe

#### Scenario: Consumidor no permitido
- **WHEN** una solicitud autenticada no presenta un `x-id-consumidor` incluido
  en la allowlist
- **THEN** el servicio SHALL responder `403`
- **AND** SHALL evitar consultas y escrituras de Bitácora

### Requirement: Propagación de identidad técnica
El servicio SHALL construir el principal autorizado con el `idConsumidor`
validado y SHALL usarlo para autorizar la operación y delimitar la
idempotencia, mientras la identidad funcional `idUsuario` del evento SHALL
obtenerse del payload validado.

#### Scenario: Registro autorizado
- **WHEN** un consumidor autorizado registra un evento válido con `idUsuario`
- **THEN** el evento SHALL asociarse con el `idUsuario` recibido y la
  idempotencia SHALL considerar el `idConsumidor` validado

#### Scenario: ConsumerId no sustituye al usuario funcional
- **WHEN** un consumidor autorizado envía un `idUsuario` diferente de su
  `idConsumidor`
- **THEN** el servicio SHALL conservar el `idUsuario` del payload y SHALL NOT
  reemplazarlo con el `idConsumidor`

#### Scenario: IdUsuario ausente
- **WHEN** un consumidor autorizado registra un evento sin `idUsuario`
- **THEN** el servicio SHALL rechazar la solicitud conforme a la validación de entrada y SHALL NOT persistir el evento

#### Scenario: ConsumerId no autorizado
- **WHEN** una solicitud contiene un `idUsuario` válido pero el
  `x-id-consumidor` está ausente o no pertenece a la allowlist
- **THEN** el servicio SHALL responder `403` y SHALL NOT resolver ni persistir
  el evento

#### Scenario: Intento de suplantación en payload
- **WHEN** un consumidor autorizado envía campos de identidad distintos de `idUsuario`, `nombre`, `apellidoPaterno` o `apellidoMaterno`
- **THEN** el servicio SHALL rechazar la petición conforme a la validación de entrada y SHALL NOT sustituir la identidad funcional del payload

### Requirement: Protección del header en observabilidad
El servicio MUST NOT registrar los valores de `x-id-consumidor`,
`idConsumidor`, `token`, `x-id-acceso` ni cuerpos completos en logs, métricas o
trazas.

#### Scenario: Solicitud autorizada
- **WHEN** una operación de Bitácora termina exitosamente
- **THEN** la telemetría SHALL conservar únicamente metadatos permitidos como operación, estado, latencia y correlación

#### Scenario: Rechazo de autorización
- **WHEN** una operación es rechazada con `401` o `403`
- **THEN** la telemetría SHALL omitir los valores de los headers y cualquier dato sensible

### Requirement: Proteger todas las operaciones de coordinación

El sistema SHALL aplicar autenticación corporativa y autorización de consumidor a cada ruta de coordinación antes de consultar o modificar una operación.

#### Scenario: Consumidor autorizado
- **WHEN** una solicitud a cualquier ruta nueva supera `token`, `x-id-acceso`, `x-id-consumidor` y la allowlist
- **THEN** el sistema construye el principal técnico y permite ejecutar sólo la operación del consumidor autenticado

#### Scenario: Consumidor ausente o no permitido
- **WHEN** la autenticación es válida pero falta `x-id-consumidor` o no pertenece a `LOGBOOK_ALLOWED_CONSUMERS`
- **THEN** el sistema responde `403` y no consulta ni modifica coordinación o eventos

### Requirement: Aislar las claves por consumidor

El sistema SHALL resolver y consultar las operaciones con la identidad confiable derivada de `x-id-consumidor`, nunca con un consumidor enviado en el body o en la URL.

#### Scenario: Consulta cruzada
- **WHEN** un consumidor consulta una `claveIdempotencia` creada por otro consumidor
- **THEN** el sistema responde `404` sin revelar la existencia, estado, huella o evento de la operación ajena

#### Scenario: Intento de suplantación
- **WHEN** el body contiene `idConsumidor` o la solicitud intenta usarlo para cambiar la identidad técnica
- **THEN** el sistema rechaza la petición con `400` o `403` y no usa ese valor para autorización o persistencia

### Requirement: Mantener la secuencia de controles

El sistema SHALL autenticar `token` y validar `x-id-acceso` antes de confiar en `x-id-consumidor` y validar el payload.

#### Scenario: Credencial inválida con consumidor enviado
- **WHEN** una solicitud contiene un `token` ausente o inválido junto con un valor de consumidor
- **THEN** el sistema responde `401`, ignora la identidad enviada y no ejecuta el caso de uso ni toca persistencia
