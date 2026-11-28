# Spec Delta

## MODIFIED Requirements

### Requirement: Las respuestas no corporativas conservan el contrato de catálogos

El sistema SHALL conservar el envelope vigente de Portal-Divisas para respuestas exitosas y errores de negocio o validación que no provengan del flujo corporativo de autenticación o llaves, aunque la estandarización se ejecute transversalmente.

#### Scenario: Respuesta exitosa de catálogo

- **WHEN** una solicitud autorizada completa el procesamiento de catálogo
- **THEN** la respuesta conserva el código, mensaje, folio, resultado y envelope de éxito actualmente definido para Portal-Divisas, sin duplicar el envelope

#### Scenario: Error de negocio o validación

- **WHEN** una operación autorizada falla por validación, ausencia de información o una regla de negocio
- **THEN** la respuesta conserva el contrato de error vigente de Portal-Divisas y no se transforma al envelope corporativo 401

#### Scenario: Respuesta cifrada de catálogo

- **WHEN** una operación autorizada devuelve campos protegidos
- **THEN** los campos protegidos se cifran sin alterar el código, mensaje, folio, detalles ni la estructura del envelope

