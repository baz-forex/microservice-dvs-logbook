# Spec Delta

## ADDED Requirements

### Requirement: Aplicar headers canónicos a la coordinación

El sistema SHALL requerir `token`, `x-id-acceso` y `x-id-consumidor` en las rutas nuevas; `x-id-correlacion`, `x-id-solicitud` y `x-id-traza` serán headers de trazabilidad opcionales.

#### Scenario: Headers completos
- **WHEN** una solicitud de coordinación contiene los headers corporativos válidos y `Content-Type: application/json` en POST
- **THEN** el sistema continúa la autenticación, autorización y validación del payload

#### Scenario: Correlación ausente
- **WHEN** una solicitud autorizada no contiene `x-id-correlacion`
- **THEN** el sistema genera una correlación, la usa en el envelope y no la utiliza como clave de idempotencia

#### Scenario: Headers de diagnóstico
- **WHEN** una solicitud contiene `x-id-solicitud` o `x-id-traza`
- **THEN** el sistema los conserva como metadatos correlacionables y no los confunde con `idCorrelacion` ni con `claveIdempotencia`

### Requirement: Mantener el envelope de seguridad

El sistema SHALL responder los rechazos de coordinación con el envelope y códigos públicos de Bitácora, sin revelar causas internas.

#### Scenario: Autenticación fallida
- **WHEN** falta o es inválido `token` o `x-id-acceso`
- **THEN** el sistema responde `401` con `AUTHENTICATION_FAILED`, no ejecuta el caso de uso y no consulta persistencia

#### Scenario: Consumidor no autorizado
- **WHEN** falta, no es confiable o no está permitido `x-id-consumidor`
- **THEN** el sistema responde `403` con `CONSUMER_NOT_AUTHORIZED`, sin revelar si existe la clave solicitada

#### Scenario: Error de coordinación
- **WHEN** la operación produce `400`, `404`, `409`, `410`, `500` o `503`
- **THEN** la respuesta conserva `codigo`, `mensaje` y `folio`, y usa un `detalles` seguro sin headers, credenciales o documentos completos

### Requirement: Redactar la telemetría de coordinación

El sistema MUST NOT registrar valores de `token`, `x-id-acceso`, `x-id-consumidor`, cookies, JWT, cuerpos completos, huellas reversibles o PII innecesaria.

#### Scenario: Operación coordinada observada
- **WHEN** una preparación, transición, consulta o reconciliación termina
- **THEN** logs, métricas y trazas contienen sólo metadatos correlacionables y dimensiones controladas

#### Scenario: Rechazo de seguridad observado
- **WHEN** una solicitud falla en autenticación o autorización
- **THEN** la respuesta y telemetría omiten valores de headers y causas internas
