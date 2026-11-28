# service-health Specification

## Purpose

Exponer health y status básicos con el mismo contrato de rutas, versionado y documentación que el módulo corporativo usado por el proyecto de referencia, sin presentar health como readiness real de dependencias externas.

## Requirements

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

### Requirement: El health corporativo no se presenta como readiness real

El sistema SHALL distinguir el health/status básico de los checks de dependencias y no SHALL afirmar que MongoDB, DocumentDB, APIs externas o SQS fueron verificados por estos endpoints.

#### Scenario: Una dependencia externa está caída

- **WHEN** MongoDB, DocumentDB o una API externa no está disponible pero la aplicación puede responder al endpoint básico
- **THEN** health/status conservan únicamente la semántica básica del módulo corporativo y no reportan una readiness de dependencia que no fue implementada

### Requirement: Las rutas de catálogo permanecen compatibles al habilitar versionado URI

El sistema SHALL conservar el prefijo, casing, métodos HTTP y las 14 operaciones de catálogo al separar el prefijo global de la versión URI.

#### Scenario: El consumidor consulta una operación legacy

- **WHEN** el consumidor solicita una de las rutas catalogadas bajo `<MICROSERVICE_PREFIX>/v<MICROSERVICE_VERSION>/api/catalogos`
- **THEN** la operación conserva su comportamiento, autorización, cifrado y envelope `Portal-Divisas`
