# Spec Delta

## ADDED Requirements

### Requirement: Proteger todas las operaciones de coordinación

El sistema SHALL aplicar autenticación corporativa y autorización de consumidor a cada ruta de coordinación antes de consultar o modificar una operación.

#### Scenario: Consumidor autorizado
- **WHEN** una solicitud a cualquier ruta nueva supera `token`, `x-id-acceso`, `x-id-consumidor` y la allowlist
- **THEN** el sistema construye el principal técnico y permite ejecutar sólo la operación del consumidor autenticado

#### Scenario: Consumidor ausente o no permitido
- **WHEN** la autenticación es válida pero falta `x-id-consumidor` o no pertenece a `LOGBOOK_ALLOWED_CONSUMERS`
- **THEN** el sistema responde `403` y no consulta ni modifica coordinación o eventos

### Requirement: Aislar las claves por consumidor

El sistema SHALL resolver y consultar las operaciones con la identidad confiable derivada de `x-id-consumidor`, nunca con un consumidor enviado en el body o en la URL.

#### Scenario: Consulta cruzada
- **WHEN** un consumidor consulta una `claveIdempotencia` creada por otro consumidor
- **THEN** el sistema responde `404` sin revelar la existencia, estado, huella o evento de la operación ajena

#### Scenario: Intento de suplantación
- **WHEN** el body contiene `idConsumidor` o la solicitud intenta usarlo para cambiar la identidad técnica
- **THEN** el sistema rechaza la petición con `400` o `403` y no usa ese valor para autorización o persistencia

### Requirement: Mantener la secuencia de controles

El sistema SHALL autenticar `token` y validar `x-id-acceso` antes de confiar en `x-id-consumidor` y validar el payload.

#### Scenario: Credencial inválida con consumidor enviado
- **WHEN** una solicitud contiene un `token` ausente o inválido junto con un valor de consumidor
- **THEN** el sistema responde `401`, ignora la identidad enviada y no ejecuta el caso de uso ni toca persistencia

