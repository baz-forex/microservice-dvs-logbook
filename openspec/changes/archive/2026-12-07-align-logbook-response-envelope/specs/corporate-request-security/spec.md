# Spec Delta

## MODIFIED Requirements

### Requirement: Compatibilidad del contrato Portal-Divisas-Configuraciones-Bitacora

El sistema MUST conservar las rutas, métodos, estados HTTP, autenticación,
autorización y transformaciones de cifrado vigentes de Bitácora, actualizando
únicamente su envelope público al contrato `Portal-Divisas-Configuraciones-Bitacora`.

#### Scenario: Solicitud válida de Catálogos

- **WHEN** una operación de Catálogos supera ambos controles corporativos
- **THEN** el sistema SHALL conservar el método, ruta, status y respuesta definidos por su contrato vigente

#### Scenario: Solicitud válida de Bitácora

- **WHEN** una operación de Bitácora supera ambos controles corporativos y la autorización de consumidor
- **THEN** el sistema SHALL conservar su payload y status HTTP, omitir `codigo` en respuestas `2xx` y usar `detalle` singular en los errores

## ADDED Requirements

### Requirement: Rechazo corporativo con envelope de Bitácora

El sistema SHALL representar los rechazos 401 y 403 de Bitácora con códigos
específicos del servicio, sin revelar credenciales, headers ni causas internas.

#### Scenario: Autenticación rechazada

- **WHEN** el proxy rechaza la credencial de una operación de Bitácora
- **THEN** el sistema responde HTTP 401 con `401.Portal-Divisas-Configuraciones-Bitacora.401401`, `info` y `x-codigo` consistentes, además de `detalle` público seguro

#### Scenario: Autorización rechazada

- **WHEN** la autenticación es válida pero el acceso o consumidor no está autorizado
- **THEN** el sistema responde HTTP 403 con `403.Portal-Divisas-Configuraciones-Bitacora.403403`, `info` y `x-codigo` consistentes, sin ejecutar el caso de uso

#### Scenario: Respuesta exitosa protegida

- **WHEN** una operación protegida de Bitácora supera autenticación y autorización
- **THEN** la respuesta HTTP 200 o 201 omite la propiedad `codigo` y no expone valores de seguridad
