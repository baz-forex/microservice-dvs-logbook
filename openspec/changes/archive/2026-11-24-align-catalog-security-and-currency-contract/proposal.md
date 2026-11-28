# Propuesta

## Por qué

Actualmente, el servicio de catálogos difiere del servicio de referencia en el manejo de errores de validación y no aplica el flujo corporativo de cifrado de respuestas a los endpoints de catálogos. Además, rechaza `activo` durante el registro de divisas, aunque esa propiedad está incluida en el DTO Java legacy, el contrato OpenAPI y la solicitud Bruno.

## Qué cambia

- Alinear el comportamiento de validación global con el servicio de referencia, incluyendo validación estricta de DTOs y conservación de detalles de validación por campo.
- Alinear el manejo de excepciones y respuestas para que los mensajes públicos genéricos no eliminen detalles útiles de validación.
- Aplicar el mecanismo corporativo de cifrado a los flujos de solicitud/respuesta de catálogos, conservando el contrato de respuesta y la autenticación por proxy de `Portal-Divisas`.
- Aceptar `activo` en el DTO de registro de divisas para mantener compatibilidad con el sistema legacy.
- Conservar la semántica de escritura legacy: una divisa recién registrada se persiste inactiva; `activo` se modifica mediante la operación de actualización existente.
- Agregar pruebas de regresión y contractuales para validación, límites de integración del cifrado y compatibilidad del payload de registro de divisas.

## Capacidades

### Capacidades nuevas

- `catalog-security-boundary`: Define la validación estricta, los detalles estructurados de error, el acceso protegido por proxy a los catálogos y el comportamiento de cifrado corporativo para las operaciones HTTP de catálogos.
- `currency-registration-contract`: Define el payload de registro aceptado y el estado inicial inactivo de una divisa recién registrada, compatible con el sistema legacy.

### Capacidades modificadas

<!-- No se modifican requisitos de capacidades existentes; el repositorio no cuenta con una especificación existente del contrato HTTP de catálogos. -->

## Impacto

- Afecta el bootstrap de presentación, el pipe de validación, el filtro de excepciones, los decoradores del controlador de catálogos y la integración de respuestas/interceptores.
- Afecta el DTO de creación de divisas y sus pruebas contractuales.
- Afecta el comportamiento HTTP de las solicitudes inválidas y de los consumidores cifrados.
- No cambia las rutas públicas de catálogos ni el prefijo de códigos de respuesta `Portal-Divisas`.
- No cambia la regla legacy de persistencia inicial: las divisas registradas comienzan con `activo: false`.
