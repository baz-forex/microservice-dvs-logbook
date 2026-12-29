# Spec Delta

## ADDED Requirements

### Requirement: Cifrado funcional en las operaciones de Logbook

Las operaciones HTTP de Logbook SHALL desencriptar los datos funcionales de la solicitud y encriptar los datos funcionales de la respuesta mediante material corporativo válido.

#### Scenario: Solicitud funcional cifrada

- **WHEN** una solicitud autenticada contiene datos funcionales cifrados en un handler de Logbook
- **THEN** el servicio SHALL desencriptar esos datos antes de aplicar validación y ejecutar el caso de uso
- **AND** SHALL conservar los tipos funcionales esperados por los DTOs y casos de uso

#### Scenario: Respuesta funcional cifrada

- **WHEN** un handler autorizado devuelve datos funcionales
- **THEN** el servicio SHALL encriptar esos datos antes de serializar la respuesta HTTP
- **AND** SHALL conservar la estructura funcional, incluyendo objetos y arreglos anidados

### Requirement: Frontera de cifrado y envelope legible

El cifrado SHALL aplicarse únicamente a datos funcionales y SHALL excluir el envelope corporativo, status HTTP y correlación de Logbook.

#### Scenario: Respuesta exitosa

- **WHEN** una operación termina con HTTP 200 o 201
- **THEN** `mensaje`, `folio` y los datos de correlación SHALL permanecer legibles
- **AND** los datos funcionales de `resultado` SHALL permanecer protegidos
- **AND** la propiedad `codigo` SHALL conservar su regla contractual vigente

#### Scenario: Respuesta de error

- **WHEN** una operación termina con HTTP 400, 401, 403, 404, 409, 410, 500 o 503
- **THEN** `codigo`, `mensaje`, `folio`, `info`, `detalle`, status HTTP y `x-id-correlacion` SHALL permanecer legibles
- **AND** SHALL NOT encriptarse la información pública necesaria para diagnosticar el error

### Requirement: Cobertura de handlers de Logbook

Todos los handlers de `LogbookController` SHALL usar la misma política custom de cifrado funcional, sin omitir rutas legacy ni rutas de coordinación.

#### Scenario: Operaciones legacy

- **WHEN** se ejecuta `POST /api/bitacora` o `GET /api/bitacora/{idBitacora}`
- **THEN** el payload funcional SHALL desencriptarse y el resultado funcional SHALL encriptarse
- **AND** las rutas, métodos, status y envelope legacy SHALL conservarse

#### Scenario: Operaciones internas y coordinación

- **WHEN** se ejecuta cualquiera de las operaciones bajo `/interno/eventos-de-auditoria`
- **THEN** el payload funcional SHALL desencriptarse y el resultado funcional SHALL encriptarse
- **AND** la autorización, idempotencia, correlación y envelope SHALL conservar sus reglas actuales

### Requirement: Fallas de cifrado seguras

Una falla de desencriptado o encriptado SHALL rechazar la operación sin ejecutar o publicar parcialmente datos funcionales.

#### Scenario: Desencriptado inválido

- **WHEN** el material cifrado de una solicitud es inválido, incompatible o no puede desencriptarse
- **THEN** el servicio SHALL responder con el error corporativo aplicable
- **AND** SHALL NOT ejecutar el caso de uso ni persistir el evento

#### Scenario: Encriptado de respuesta fallido

- **WHEN** el servicio no puede encriptar los datos funcionales de una respuesta
- **THEN** SHALL responder con un error sanitizado
- **AND** SHALL NOT devolver datos funcionales en texto claro
- **AND** SHALL conservar la correlación permitida para diagnóstico

### Requirement: Compatibilidad de autorización y observabilidad

La política custom SHALL conservar el orden de autenticación, acceso, autorización de consumidor y cifrado, además de la redacción y correlación vigentes.

#### Scenario: Rechazo previo al caso de uso

- **WHEN** falla el token, `x-id-acceso` o `x-id-consumidor`
- **THEN** el servicio SHALL responder 401 o 403 según el contrato actual
- **AND** SHALL NOT desencriptar datos funcionales, ejecutar el caso de uso ni persistir eventos

#### Scenario: Diagnóstico correlacionable

- **WHEN** se procesa una solicitud cifrada o se genera un error de cifrado
- **THEN** los logs SHALL conservar sólo correlación, operación, estado y latencia permitidos
- **AND** SHALL excluir tokens, llaves, ciphertexts, payloads completos y datos funcionales sensibles
