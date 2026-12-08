# Spec Delta

## ADDED Requirements

### Requirement: Usar identificadores técnicos canónicos en el registro

El registro interno SHALL transportar la identidad técnica como `idConsumidor`
y la correlación como `idCorrelacion` en dominio, coordinación y persistencia.

#### Scenario: Registro con contexto canónico

- **WHEN** una solicitud autorizada registra un evento válido
- **THEN** el caso de uso SHALL construir el evento con `idConsumidor` e
  `idCorrelacion` obtenidos del contexto confiable

#### Scenario: Correlación legacy no aceptada en el contexto

- **WHEN** el contexto de registro contiene `correlationId` en lugar de
  `idCorrelacion`
- **THEN** el sistema SHALL rechazar el contexto y SHALL NOT persistir el
  evento

#### Scenario: Consumidor legacy no aceptado en el contexto

- **WHEN** el contexto de registro contiene `consumerId` en lugar de
  `idConsumidor`
- **THEN** el sistema SHALL rechazar el contexto y SHALL NOT persistir el
  evento

### Requirement: Aplicar idempotencia con el consumidor canónico

La combinación de `idConsumidor` y `claveIdempotencia` SHALL ser la única
referencia de idempotencia del registro interno.

#### Scenario: Primera clave de idempotencia

- **WHEN** un consumidor autorizado registra una `claveIdempotencia` no
  utilizada
- **THEN** el sistema SHALL persistir un único evento asociado con
  `idConsumidor`

#### Scenario: Clave repetida por el mismo consumidor

- **WHEN** el mismo `idConsumidor` reenvía una `claveIdempotencia` ya registrada
- **THEN** el sistema SHALL evitar una segunda escritura y responder HTTP 409

#### Scenario: Misma clave en consumidores distintos

- **WHEN** dos `idConsumidor` autorizados utilizan el mismo valor de
  `claveIdempotencia`
- **THEN** el sistema SHALL tratar sus registros como operaciones
  independientes
