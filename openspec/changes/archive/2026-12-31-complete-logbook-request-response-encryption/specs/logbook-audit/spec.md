# Spec Delta

## MODIFIED Requirements

### Requirement: Consultar un evento por identificador

El sistema SHALL permitir recuperar un evento individual por su identificador y distinguir ausencia de información de un error interno mediante el envelope de Bitácora. Cuando la operación sea exitosa, los datos funcionales de `resultado` SHALL permanecer protegidos conforme a la política de respuestas.

#### Scenario: Evento existente
- **WHEN** un consumidor autorizado solicita un identificador existente
- **THEN** el sistema responde HTTP 200 con el evento en `resultado`
- **AND** los datos funcionales del evento permanecen cifrados con `RSA_OAEP`
- **AND** omite `codigo` y conserva legibles `mensaje`, `folio`, status y correlación

#### Scenario: Evento inexistente
- **WHEN** un consumidor autorizado solicita un identificador que no existe
- **THEN** el sistema responde HTTP 404 con `404.Portal-Divisas-Configuraciones-Bitacora.404404`
- **AND** no revela detalles internos de persistencia
- **AND** no cifra los campos públicos del envelope de error

## ADDED Requirements

### Requirement: Proteger request y response por operación

Cada operación HTTP de Logbook SHALL aplicar la metadata de cifrado de su contrato a todos los campos funcionales protegidos de request y response.

#### Scenario: Request protegido
- **WHEN** una solicitud autorizada contiene un campo funcional protegido
- **THEN** el servicio lo desencripta con `AES_GCM` antes de validar y ejecutar el caso de uso
- **AND** conserva los tipos funcionales esperados

#### Scenario: Response protegido
- **WHEN** una operación autorizada devuelve un resultado funcional
- **THEN** el servicio cifra `resultado` y sus datos funcionales anidados con `RSA_OAEP`
- **AND** conserva la estructura funcional de objetos y arreglos

#### Scenario: Campo público del envelope
- **WHEN** la respuesta contiene `codigo`, `mensaje`, `folio`, `info`, `detalle`, status HTTP o correlación
- **THEN** esos campos permanecen legibles y sin metadata de cifrado

#### Scenario: Transformación inválida
- **WHEN** un campo protegido no puede desencriptarse o cifrarse
- **THEN** el servicio responde con el error corporativo aplicable
- **AND** no ejecuta ni publica la operación funcional en claro
