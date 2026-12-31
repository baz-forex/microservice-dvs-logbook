# Spec Delta

## MODIFIED Requirements

### Requirement: Compatibilidad del contrato Portal-Divisas-Configuraciones-Bitacora

El sistema MUST conservar las rutas, métodos, estados HTTP, autenticación, autorización y transformaciones de cifrado vigentes de Bitácora, actualizando únicamente su envelope público al contrato `Portal-Divisas-Configuraciones-Bitacora`. La política SHALL usar `AES_GCM` para requests funcionales y `RSA_OAEP` para responses funcionales.

#### Scenario: Solicitud válida de Bitácora
- **WHEN** una operación de Bitácora supera ambos controles corporativos y la autorización de consumidor
- **THEN** el sistema SHALL conservar su payload y status HTTP
- **AND** SHALL desencriptar los campos funcionales de request con `AES_GCM`
- **AND** SHALL omitir `codigo` en respuestas `2xx`
- **AND** SHALL cifrar sólo el `resultado` funcional con `RSA_OAEP`

#### Scenario: Rechazo previo al cifrado
- **WHEN** falla el token, `x-id-acceso` o `x-id-consumidor`
- **THEN** el sistema responde `401` o `403` conforme al contrato vigente
- **AND** SHALL NOT desencriptar el payload ni ejecutar el caso de uso

## ADDED Requirements

### Requirement: Respuesta exitosa protegida

Las respuestas exitosas de Bitácora SHALL proteger los datos funcionales con `RSA_OAEP` sin transformar los campos públicos del envelope.

#### Scenario: Response envuelto antes de la transformación
- **WHEN** un handler produce un resultado funcional sin envelope
- **THEN** la frontera de cifrado SHALL construir o recibir el envelope antes de aplicar la política de response
- **AND** SHALL cifrar el resultado antes de su publicación HTTP

#### Scenario: Envelope público legible
- **WHEN** una respuesta contiene `codigo`, `mensaje`, `folio`, `info`, `detalle`, status HTTP o correlación
- **THEN** esos valores SHALL permanecer legibles
- **AND** SHALL NOT recibir metadata de `RSA_OAEP`
