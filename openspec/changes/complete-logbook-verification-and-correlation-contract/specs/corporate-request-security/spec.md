# Spec Delta

## MODIFIED Requirements

### Requirement: Documentación OpenAPI de seguridad corporativa

El contrato OpenAPI de las operaciones de Bitácora MUST declarar como headers
requeridos el token de proxy configurado, `x-id-acceso` y `x-id-consumidor`,
además de declarar `x-id-correlacion` como header opcional de correlación en
cada operación bajo `/interno/eventos-de-auditoria`, sin exponer valores de
credenciales. Los headers corporativos SHALL aparecer como parámetros en cada
operación, además de conservar sus esquemas de seguridad.

#### Scenario: Headers visibles en todas las operaciones

- **WHEN** se genera el documento OpenAPI de `LogbookController`
- **THEN** cada operación bajo `/interno/eventos-de-auditoria` SHALL declarar
  como parámetros requeridos el header de proxy configurado, `x-id-acceso` y
  `x-id-consumidor`
- **AND** SHALL declarar `x-id-correlacion` como parámetro opcional
- **AND** SHALL conservar los requisitos de seguridad para el token de proxy
  configurado y `x-id-acceso`

#### Scenario: Cobertura de endpoints de auditoría

- **WHEN** se revisan las operaciones documentadas bajo
  `/interno/eventos-de-auditoria`
- **THEN** `POST` base, `preparar`, `confirmar`, `cancelar`,
  `reconciliacion` y `GET` por `claveIdempotencia` SHALL mostrar
  `x-id-correlacion` como header opcional

#### Scenario: Nombres configurables

- **WHEN** la configuración cambia los nombres de los headers corporativos
- **THEN** el documento OpenAPI SHALL usar los nombres configurados en los
  parámetros de header y esquemas de seguridad correspondientes
- **AND** SHALL NOT fijar nombres ni valores de credenciales en el código
