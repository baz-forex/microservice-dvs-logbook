# Spec Delta

## MODIFIED Requirements

### Requirement: El servicio expone health versionado

El sistema SHALL exponer un endpoint GET de health bajo el prefijo global y la versión URI configurados, con el resultado básico `Ok` dentro del envelope global de éxito.

#### Scenario: El consumidor consulta health

- **WHEN** un consumidor solicita `GET <MICROSERVICE_PREFIX>/v<MICROSERVICE_VERSION>/health`
- **THEN** el servicio responde HTTP 200 con `mensaje`, `folio` y `resultado: "Ok"`

#### Scenario: Health no requiere autorización de catálogo

- **WHEN** un consumidor consulta health sin headers de proxy o cifrado de catálogo
- **THEN** el endpoint responde con el envelope global de salud y no ejecuta guards de las operaciones de catálogo

### Requirement: El servicio expone status versionado

El sistema SHALL exponer un endpoint GET de status bajo el prefijo global y la versión URI configurados, devolviendo el resultado vacío definido por la versión corporativa habilitada dentro del envelope global de éxito.

#### Scenario: El consumidor consulta status

- **WHEN** un consumidor solicita `GET <MICROSERVICE_PREFIX>/v<MICROSERVICE_VERSION>/status`
- **THEN** el servicio responde HTTP 200 con `mensaje`, `folio` y `resultado: {}`

