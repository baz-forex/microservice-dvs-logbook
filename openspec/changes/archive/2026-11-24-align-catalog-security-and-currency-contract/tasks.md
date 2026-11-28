# Tasks

## 1. Validación y errores HTTP

- [x] 1.1 Alinear la configuración global de validación con el servicio de referencia, incluyendo el rechazo de propiedades no declaradas, valores desconocidos, transformación y una fábrica de excepciones corporativa; verificarlo con pruebas de DTO y bootstrap.
- [x] 1.2 Implementar la traducción de errores de `class-validator` a detalles por propiedad y conservarlos en la envolvente `Portal-Divisas`; verificar que un payload inválido devuelve HTTP 400, `400.Portal-Divisas.400`, mensaje genérico y detalles accionables.
- [x] 1.3 Ajustar el filtro global para distinguir el mensaje público de los detalles técnicos, sanitizar excepciones no controladas y conservar los headers/status existentes; verificar los casos 400, 401, 403, 404 y 500 en pruebas HTTP.

## 2. Protección y cifrado corporativo

- [x] 2.1 Definir las clases de campos cifrables/descifrables para las operaciones de catálogos a partir del contrato corporativo y cubrir su configuración con pruebas unitarias de métodos de cifrado.
- [x] 2.2 Integrar `UseEncryptionV2` en los controladores de catálogos sin retirar `CorporateProxyGuard`, manteniendo la envolvente `Portal-Divisas` y evitando cifrar las rutas de health o las respuestas de error; verificar metadatos, guardas e interceptores en pruebas de controller.
- [x] 2.3 Agregar una prueba de integración con llaves sintéticas que compruebe el descifrado de entrada, la ejecución del caso de uso y el cifrado de valores protegidos en la respuesta; verificar que el status y los metadatos de la envolvente permanezcan legibles.

## 3. Contrato de registro de divisas

- [x] 3.1 Incorporar `activo` al DTO de registro, aceptar `id` y `_id` según el contrato legacy y validar `activo` como booleano; verificar payload válido, alias `_id`, campo inválido y propiedades desconocidas.
- [x] 3.2 Mantener el estado inicial `activo: false` en la fábrica, los repositorios y los límites generados aunque la petición incluya `activo: true`; verificar que la divisa y sus límites no se activen durante el alta.
- [x] 3.3 Confirmar que el PUT continúa siendo la única operación que modifica el estado activo y que solo actualiza ese campo; verificar actualización existente, identificador inexistente y tipos inválidos.
- [x] 3.4 Actualizar fixtures y pruebas contractuales del POST `/api/catalogos/divisas/registrar` para incluir `activo` y verificar compatibilidad con la solicitud Bruno/Java.

## 4. Verificación integrada

- [x] 4.1 Ejecutar `pnpm type-check`, `pnpm lint`, `pnpm architecture` y `pnpm test`; verificar que el cambio no rompa contratos, arquitectura ni pruebas existentes.
- [x] 4.2 Ejecutar la prueba HTTP/contractual completa con los headers configurados y validar las rutas POST, PUT y GET bajo el flujo de proxy y cifrado; verificar que no se publiquen tokens ni llaves en logs o fixtures.
