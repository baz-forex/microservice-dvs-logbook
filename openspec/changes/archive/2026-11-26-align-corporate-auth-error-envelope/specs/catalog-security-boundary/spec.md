# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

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

The system SHALL conservar el envelope vigente de Portal-Divisas para respuestas exitosas y errores de negocio o validación que no provengan del flujo corporativo de autenticación o llaves.

#### Scenario: Respuesta exitosa de catálogo

- **WHEN** una solicitud autorizada completa el procesamiento de catálogo
- **THEN** la respuesta conserva el código, mensaje, resultado y envelope de éxito actualmente definido para Portal-Divisas

#### Scenario: Error de negocio o validación

- **WHEN** una operación autorizada falla por validación, ausencia de información o una regla de negocio
- **THEN** la respuesta conserva el contrato de error vigente de Portal-Divisas y no se transforma al envelope corporativo 401
