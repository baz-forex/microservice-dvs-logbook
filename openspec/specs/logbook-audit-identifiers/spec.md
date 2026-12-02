# logbook-audit-identifiers Specification

## Purpose

Define identificadores nativos de MongoDB para los nuevos eventos de auditoría,
manteniendo una representación hexadecimal en la API y excluyendo los
documentos legacy cuyo `_id` fue persistido como string.

## Requirements

### Requirement: Registrar nuevos eventos con ObjectId nativo

El sistema SHALL aceptar y persistir nuevos eventos únicamente cuando su
identificador sea un ObjectId hexadecimal válido, almacenándolo como `_id`
BSON `ObjectId` y devolviendo su representación hexadecimal.

#### Scenario: Registro con identificador válido

- **WHEN** un consumidor autorizado envía un evento con un identificador
  hexadecimal válido de 24 caracteres
- **THEN** el sistema SHALL persistir `_id` como `ObjectId` nativo y responder
  HTTP 201 con el identificador hexadecimal

#### Scenario: Registro con timestamp o formato inválido

- **WHEN** un consumidor autorizado envía un identificador timestamp, vacío o
  que no representa un ObjectId válido
- **THEN** el sistema SHALL responder HTTP 400 y SHALL NOT persistir el evento

#### Scenario: Registro duplicado

- **WHEN** un consumidor autorizado envía un identificador ObjectId ya
  utilizado por otro evento
- **THEN** el sistema SHALL responder HTTP 409 y SHALL NOT crear otra escritura

### Requirement: Consultar un evento por ObjectId

El sistema SHALL resolver la consulta individual usando únicamente el valor
hexadecimal convertido a `ObjectId` y SHALL rechazar identificadores legacy.

#### Scenario: Consulta de un evento nativo existente

- **WHEN** un consumidor autorizado solicita un identificador hexadecimal
  válido que corresponde a un `_id` ObjectId
- **THEN** el sistema SHALL responder HTTP 200 con el identificador
  hexadecimal y los datos del evento

#### Scenario: Consulta con identificador legacy o inválido

- **WHEN** un consumidor autorizado solicita un timestamp string o cualquier
  valor que no sea un ObjectId válido
- **THEN** el sistema SHALL responder HTTP 400 sin consultar el evento legacy

#### Scenario: ObjectId válido inexistente

- **WHEN** un consumidor autorizado solicita un ObjectId válido que no existe
- **THEN** el sistema SHALL responder HTTP 404 sin revelar detalles de
  persistencia

### Requirement: Consultar únicamente eventos con ObjectId

Las consultas filtradas SHALL considerar únicamente documentos cuyo `_id` sea
un `ObjectId` nativo, ordenarlos de forma descendente y excluir documentos
legacy con `_id` string.

#### Scenario: Consulta con eventos nativos y legacy

- **WHEN** una consulta válida coincide con eventos de ambos tipos de `_id`
- **THEN** la respuesta SHALL incluir únicamente los eventos con `_id`
  ObjectId, en orden descendente

#### Scenario: Consulta por rango de fechas

- **WHEN** una consulta válida contiene fechas de inicio o fin
- **THEN** el sistema SHALL construir el rango sobre valores `ObjectId` y SHALL
  excluir documentos cuyo `_id` sea string

### Requirement: Conservar los documentos legacy sin migración

El sistema SHALL dejar intactos los documentos existentes con `_id` string y
no SHALL ejecutar backfill, conversión, dual-write ni actualización de
referencias como parte de este cambio.

#### Scenario: Despliegue del fix

- **WHEN** se despliega la implementación con documentos legacy presentes
- **THEN** los documentos legacy SHALL permanecer sin modificaciones y las
  nuevas escrituras SHALL usar únicamente `_id` ObjectId
