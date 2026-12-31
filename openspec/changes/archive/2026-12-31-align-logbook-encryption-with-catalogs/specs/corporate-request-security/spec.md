# Spec Delta

## ADDED Requirements

### Requirement: Mantener la frontera corporativa antes del cifrado

La transformación criptográfica de una operación protegida SHALL ocurrir únicamente después de autenticación, validación de acceso y autorización del consumidor.

#### Scenario: Rechazo previo a la transformación

- **WHEN** falla el token, `x-id-acceso` o `x-id-consumidor`
- **THEN** el servicio SHALL responder 401 o 403 conforme al contrato vigente
- **AND** SHALL NOT desencriptar el payload ni ejecutar el caso de uso

#### Scenario: Solicitud autorizada

- **WHEN** una solicitud supera autenticación, acceso y autorización
- **THEN** el servicio SHALL aplicar la política criptográfica de la operación antes de la validación funcional y ejecución del handler

### Requirement: Delegar la transformación al contrato criptográfico corporativo

Logbook SHALL utilizar el contrato corporativo de cifrado con la metadata de la operación y SHALL evitar una política paralela que pueda omitir campos declarados o transformar el envelope.

#### Scenario: Campo declarado en la política

- **WHEN** una propiedad del request está declarada como protegida para la operación y contiene material válido
- **THEN** SHALL ser procesada por la integración criptográfica corporativa
- **AND** el handler SHALL recibir su valor funcional

#### Scenario: Envelope público

- **WHEN** una respuesta contiene envelope corporativo y datos funcionales
- **THEN** el envelope SHALL permanecer legible
- **AND** sólo los datos funcionales declarados SHALL ser transformados
