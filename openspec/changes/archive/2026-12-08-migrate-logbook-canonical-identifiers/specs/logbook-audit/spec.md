# Spec Delta

> Delta histórica del cambio archivado; no es la especificación normativa
> vigente. Consulta `openspec/specs/logbook-audit/spec.md` para el comportamiento
> actual.

## ADDED Requirements

### Requirement: Usar headers canónicos de Bitácora

Las operaciones de Bitácora SHALL usar `x-id-consumidor` para identificar al
consumidor y `x-id-correlacion` para correlacionar la solicitud, sin aceptar
los nombres legacy como transporte.

#### Scenario: Solicitud con headers canónicos

- **WHEN** una solicitud autenticada contiene `x-id-consumidor` autorizado y
  `x-id-correlacion`
- **THEN** la operación SHALL usar esos valores para autorización y
  correlación, sin leer headers legacy

#### Scenario: Correlación ausente

- **WHEN** una solicitud autenticada contiene `x-id-consumidor` autorizado
  pero no contiene `x-id-correlacion`
- **THEN** el servicio SHALL generar una correlación en la frontera y SHALL
  propagarla como `x-id-correlacion` y `x-request-id`

#### Scenario: Header legacy como único transporte

- **WHEN** una solicitud contiene `consumerId` o `x-correlation-id` sin el
  header canónico correspondiente
- **THEN** el servicio SHALL rechazarla y SHALL NOT ejecutar la operación de
  Bitácora

### Requirement: Persistir identificadores canónicos

Los nuevos eventos SHALL persistir únicamente `idConsumidor` e
`idCorrelacion` como campos técnicos de consumidor y correlación.

#### Scenario: Nuevo evento con contexto autorizado

- **WHEN** un consumidor autorizado registra un evento válido
- **THEN** el documento SHALL contener `idConsumidor` e `idCorrelacion` y SHALL
  NOT contener `consumerId` ni `correlationId`

#### Scenario: Documento sin campos canónicos

- **WHEN** una consulta encuentra un documento que sólo contiene campos
  legacy de consumidor o correlación
- **THEN** el documento SHALL quedar fuera del resultado de las operaciones
  nuevas de NestJS

#### Scenario: Unicidad por consumidor canónico

- **WHEN** dos registros usan el mismo `idConsumidor` y la misma
  `claveIdempotencia`
- **THEN** el segundo registro SHALL responder HTTP 409 y SHALL NOT crear otra
  escritura
