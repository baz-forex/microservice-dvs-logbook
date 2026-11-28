# Currency Registration Contract Specification

## Purpose

Definir el payload de registro de divisas y las reglas de transición de estado necesarias para conservar la compatibilidad con el API Java legacy de catálogos y sus consumidores actuales.

## Requirements

### Requirement: El registro de divisas acepta la estructura de catálogo legacy

The currency-registration operation SHALL aceptar `id` o `_id`, `descripcion` y `activo` usando los nombres de propiedades JSON legacy, y SHALL validar `activo` como booleano cuando se proporcione.

#### Scenario: Registro con payload legacy

- **WHEN** un cliente registra una divisa con `id`, `descripcion` y un `activo` booleano
- **THEN** la solicitud pasa la validación del DTO y continúa hacia la revisión de duplicados y el registro

#### Scenario: Registro usando el alias `_id`

- **WHEN** un cliente registra una divisa usando `_id` en lugar de `id` y proporciona las demás propiedades obligatorias
- **THEN** el servicio resuelve `_id` como identificador de la divisa y procesa el registro

#### Scenario: Valor inválido de `activo`

- **WHEN** un cliente registra una divisa con un `activo` que no es booleano
- **THEN** el sistema devuelve HTTP 400 y no crea la divisa ni la propaga a dependencias

### Requirement: Las divisas nuevas comienzan inactivas

The currency-registration operation SHALL persistir una divisa recién creada con `activo` en `false`, sin importar el valor de entrada proporcionado para `activo`, igual que el comportamiento Java legacy.

#### Scenario: Registro con `activo` en true

- **WHEN** se registra una divisa válida con `activo: true`
- **THEN** la divisa se crea con `activo: false`

#### Scenario: Registro con `activo` en false

- **WHEN** se registra una divisa válida con `activo: false`
- **THEN** la divisa se crea con `activo: false`

### Requirement: La activación de divisas permanece como operación de actualización

The system SHALL cambiar el estado persistido de la divisa únicamente mediante la operación de actualización existente, sin cambiar la semántica del registro.

#### Scenario: Activar una divisa existente

- **WHEN** un cliente actualiza una divisa existente con un `activo` booleano
- **THEN** solo se actualiza el estado activo de la divisa y la respuesta usa el contrato existente de éxito o no encontrado de Portal-Divisas

#### Scenario: El registro no activa registros en dependencias

- **WHEN** el registro de la divisa termina correctamente
- **THEN** la divisa y sus límites iniciales generados permanecen inactivos, conforme al flujo de registro legacy
