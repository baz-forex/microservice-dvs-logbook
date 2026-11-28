# Catalog Security Boundary Specification

## Purpose

Definir la frontera HTTP protegida de las operaciones de catálogos para que los errores de validación, las decisiones de autorización, los envelopes de respuesta y el cifrado corporativo sean compatibles con el comportamiento de referencia aprobado.

## Requirements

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

The system SHALL requerir un token de proxy válido y un contexto de acceso procesable para cada operación de catálogo, incluidas las operaciones de lectura y escritura, sin reemplazar los errores públicos del flujo corporativo.

#### Scenario: Falta el token del proxy

- **WHEN** un cliente invoca una operación de catálogo sin un token de proxy válido
- **THEN** el sistema devuelve HTTP 401 con el envelope corporativo de error y el detalle original de autenticación del proxy, sin ejecutar la operación

#### Scenario: Falta el identificador de acceso

- **WHEN** un cliente invoca una operación de catálogo sin un identificador de acceso procesable o el servicio de seguridad rechaza ese acceso
- **THEN** el sistema devuelve HTTP 401 con el envelope corporativo de error y conserva el detalle original de consulta de llaves, sin ejecutar la operación

#### Scenario: Falla la consulta remota de llaves

- **WHEN** el token del proxy es válido, el identificador de acceso está presente y la consulta al servicio de seguridad falla
- **THEN** el sistema devuelve HTTP 401 con el detalle original `Ocurrió un error al consultar las llaves.` y no ejecuta la operación ni realiza persistencia

#### Scenario: Contexto de proxy válido

- **WHEN** un cliente proporciona un token de proxy válido y un identificador de acceso cuyas llaves pueden obtenerse
- **THEN** la solicitud puede continuar hacia la validación y el procesamiento de la operación

### Requirement: Los errores corporativos de autenticación conservan el envelope de referencia

The system SHALL devolver el status, código, folio, URL de información, headers y detalle del contrato corporativo para los errores 401 originados por autenticación del proxy o consulta de llaves.

#### Scenario: Error 401 de autenticación o llaves

- **WHEN** el flujo corporativo produce una excepción 401 antes de ejecutar el controlador
- **THEN** la respuesta usa HTTP 401, el código `401.Portal-Divisas-Configuraciones-Catalogos.401401`, un folio nuevo, el mensaje `No estás autorizado, favor de validar.`, la URL `https://baz-developer.bancoazteca.com.mx/info#401.Portal-Divisas-Configuraciones-Catalogos.401401` y la propiedad singular `detalle`

#### Scenario: Detalle original publicado en body y headers

- **WHEN** una excepción 401 corporativa contiene un detalle público emitido por el paquete de autenticación o llaves
- **THEN** el mismo detalle se conserva en `detalle` del body y en `x-detalle`, junto con `x-codigo`, `x-mensaje`, `x-folio` y `x-info`

#### Scenario: Error corporativo antes de la operación

- **WHEN** ocurre un error 401 durante la autenticación o la obtención de llaves
- **THEN** el controlador, el caso de uso y los adaptadores de persistencia no son invocados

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

### Requirement: Los datos protegidos de catálogos usan cifrado corporativo

The system SHALL aplicar el flujo corporativo de cifrado de solicitudes y respuestas a las operaciones de catálogo que expongan o reciban valores protegidos, manteniendo intactos el envelope de respuesta y el contrato de estados de Portal-Divisas.

#### Scenario: Solicitud protegida cifrada

- **WHEN** un cliente autorizado envía una solicitud protegida de catálogo usando el contrato de cifrado corporativo
- **THEN** la operación recibe los valores descifrados y procesa la solicitud normalmente

#### Scenario: Respuesta protegida

- **WHEN** una operación autorizada de catálogo devuelve valores protegidos
- **THEN** los valores protegidos se cifran conforme al contrato de cifrado corporativo y la respuesta permanece envuelta en el envelope de Portal-Divisas
