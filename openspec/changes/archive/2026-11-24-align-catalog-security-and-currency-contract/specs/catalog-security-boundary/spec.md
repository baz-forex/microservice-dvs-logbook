# Delta de especificación

## Purpose

Definir la frontera HTTP protegida de las operaciones de catálogos para que los errores de validación, las decisiones de autorización, los envelopes de respuesta y el cifrado corporativo sean compatibles con el comportamiento de referencia aprobado.

## ADDED Requirements

### Requirement: Las solicitudes de catálogos aplican el contrato de entrada declarado

The system SHALL validar los cuerpos de las solicitudes de catálogos contra el contrato de la operación, rechazar propiedades desconocidas y rechazar valores con tipos inválidos o campos obligatorios faltantes antes de ejecutar la operación de aplicación.

#### Scenario: Propiedad desconocida en la solicitud

- **WHEN** un cliente envía una solicitud de catálogo que contiene una propiedad no declarada por esa operación
- **THEN** el sistema devuelve HTTP 400 y no ejecuta la operación de aplicación

#### Scenario: Valor inválido en la solicitud

- **WHEN** un cliente envía una solicitud de catálogo con un valor obligatorio faltante o un tipo de valor inválido
- **THEN** el sistema devuelve HTTP 400 y no realiza persistencia ni propagación hacia dependencias

### Requirement: Los errores de validación conservan detalles accionables

The system SHALL devolver el envelope de error de Portal-Divisas con un mensaje genérico de validación y detalles por campo que identifiquen cada propiedad o restricción rechazada.

#### Scenario: Falla la validación de la solicitud

- **WHEN** la validación rechaza una o más propiedades de la solicitud
- **THEN** la respuesta tiene el código `400.Portal-Divisas.400`, el mensaje `Petición no válida.` y detalles que describen las propiedades rechazadas

#### Scenario: Solicitud válida

- **WHEN** todas las propiedades de la solicitud cumplen el contrato de la operación
- **THEN** la validación no genera una respuesta de error y la solicitud continúa hacia la operación protegida

### Requirement: Las operaciones de catálogos requieren autorización del proxy corporativo

The system SHALL requerir un token de proxy válido y configurado, así como un identificador de acceso, para cada operación de catálogo, incluidas las operaciones de lectura y escritura.

#### Scenario: Falta el token del proxy

- **WHEN** un cliente invoca una operación de catálogo sin el token de proxy configurado
- **THEN** el sistema devuelve HTTP 401 y no ejecuta la operación

#### Scenario: Falta el identificador de acceso

- **WHEN** un cliente invoca una operación de catálogo sin el identificador de acceso configurado
- **THEN** el sistema devuelve HTTP 403 y no ejecuta la operación

#### Scenario: Contexto de proxy válido

- **WHEN** un cliente proporciona un token de proxy y un identificador de acceso válidos
- **THEN** la solicitud puede continuar hacia la validación y el procesamiento de la operación

### Requirement: Los datos protegidos de catálogos usan cifrado corporativo

The system SHALL aplicar el flujo corporativo de cifrado de solicitudes y respuestas a las operaciones de catálogo que expongan o reciban valores protegidos, manteniendo intactos el envelope de respuesta y el contrato de estados de Portal-Divisas.

#### Scenario: Solicitud protegida cifrada

- **WHEN** un cliente autorizado envía una solicitud protegida de catálogo usando el contrato de cifrado corporativo
- **THEN** la operación recibe los valores descifrados y procesa la solicitud normalmente

#### Scenario: Respuesta protegida

- **WHEN** una operación autorizada de catálogo devuelve valores protegidos
- **THEN** los valores protegidos se cifran conforme al contrato de cifrado corporativo y la respuesta permanece envuelta en el envelope de Portal-Divisas
