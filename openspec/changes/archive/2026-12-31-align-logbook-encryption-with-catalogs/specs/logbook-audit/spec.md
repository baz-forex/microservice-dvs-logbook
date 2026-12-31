# Spec Delta

## ADDED Requirements

### Requirement: Aplicar la política de cifrado declarada por operación

Cada operación HTTP de Logbook SHALL aplicar únicamente los campos de request y respuesta definidos por su política de cifrado, incluyendo las propiedades cifradas del DTO de consulta cuando el contrato las requiera.

#### Scenario: Consulta legacy con payload cifrado

- **WHEN** `POST /api/bitacora` recibe `idModulo`, fechas o `idUsuario` cifrados según la política de la operación
- **THEN** el caso de uso SHALL recibir esos valores desencriptados antes de ejecutar la consulta
- **AND** la validación SHALL conservar los tipos y formatos funcionales esperados

#### Scenario: Campo no protegido

- **WHEN** una solicitud contiene una propiedad que no pertenece a la política de cifrado de su operación
- **THEN** el servicio SHALL conservarla sin transformación criptográfica
- **AND** SHALL rechazar propiedades desconocidas conforme al contrato vigente

### Requirement: Desencriptar antes de ejecutar la operación

El servicio SHALL completar la desencriptación de los campos protegidos antes de ejecutar el caso de uso y SHALL rechazar una transformación inválida sin ejecutar la operación.

#### Scenario: Desencriptado exitoso

- **WHEN** una solicitud autorizada contiene material cifrado válido
- **THEN** el handler SHALL ejecutar el caso de uso únicamente con los valores desencriptados

#### Scenario: Desencriptado fallido

- **WHEN** un campo protegido contiene material incompatible o no puede desencriptarse
- **THEN** el servicio SHALL responder con el error corporativo aplicable
- **AND** SHALL NOT ejecutar ni persistir la operación

### Requirement: Proteger únicamente los datos funcionales de respuesta

Las respuestas SHALL cifrar los campos funcionales definidos por la política de la operación y SHALL conservar legibles el envelope, status HTTP y correlación.

#### Scenario: Respuesta exitosa con resultado funcional

- **WHEN** una operación autorizada devuelve datos funcionales
- **THEN** esos datos SHALL permanecer cifrados en la respuesta HTTP
- **AND** `codigo`, `mensaje`, `folio`, `info`, `detalle` y la correlación SHALL conservar su representación pública

#### Scenario: Respuesta con estructuras anidadas

- **WHEN** el resultado contiene objetos o arreglos funcionales anidados
- **THEN** la protección SHALL conservar la estructura y SHALL cubrir los campos funcionales protegidos
