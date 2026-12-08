# Spec Delta

## MODIFIED Requirements

### Requirement: Registrar eventos mediante endpoint interno

El sistema SHALL exponer `POST /interno/eventos-de-auditoria` para microservicios registrados y autorizados, con escritura exclusiva en Logbook NestJS e idempotencia por identificador estable. La respuesta exitosa SHALL conservar HTTP 201 y omitir la propiedad `codigo`; las respuestas no `2xx` SHALL usar el envelope corporativo de Bitácora.

#### Scenario: Registro servicio-a-servicio exitoso
- **WHEN** un microservicio autorizado envía un payload válido con identificador, módulo, acción, descripción y correlación
- **THEN** el sistema persiste un único evento, responde HTTP 201 con su identificador en `resultado` y omite `codigo`

#### Scenario: Registro duplicado
- **WHEN** se envía un identificador ya utilizado
- **THEN** el sistema no crea otra escritura, responde HTTP 409 y usa `409.Portal-Divisas-Configuraciones-Bitacora.409409` en `codigo`

#### Scenario: Consumidor no autorizado
- **WHEN** la credencial está ausente, es inválida o el microservicio no pertenece a la allowlist aprobada
- **THEN** el sistema responde HTTP 401 o 403 antes de resolver identidad o persistir datos, con el código corporativo correspondiente

#### Scenario: Payload o dependencia inválida
- **WHEN** el payload excede límites, contiene contenido no permitido o la persistencia no está disponible
- **THEN** el sistema responde HTTP 400, 500 o 503 según la causa pública, usa el patrón corporativo correspondiente y no registra el cuerpo completo

### Requirement: Consultar eventos por filtros legacy

El sistema SHALL permitir consultar eventos por módulo, rango de fechas y usuario, ordenados del más reciente al más antiguo, conservando el envelope de Bitácora con `mensaje`, `folio`, `info`, `detalle` y `resultado` cuando correspondan.

#### Scenario: Consulta filtrada
- **WHEN** un consumidor autorizado envía módulo y filtros de fecha o usuario válidos
- **THEN** la respuesta HTTP 200 contiene los eventos en orden descendente, omite `codigo` y conserva `mensaje`, `folio` y `resultado`

#### Scenario: Consulta sin resultados
- **WHEN** los filtros válidos no encuentran eventos
- **THEN** el sistema responde HTTP 404 con `404.Portal-Divisas-Configuraciones-Bitacora.404404`, `info` compatible y `detalle` singular

### Requirement: Consultar un evento por identificador

El sistema SHALL permitir recuperar un evento individual por su identificador y distinguir ausencia de información de un error interno mediante el envelope de Bitácora.

#### Scenario: Evento existente
- **WHEN** un consumidor autorizado solicita un identificador existente
- **THEN** el sistema responde HTTP 200 con el evento en `resultado`, omite `codigo` y conserva `mensaje` y `folio`

#### Scenario: Evento inexistente
- **WHEN** un consumidor autorizado solicita un identificador que no existe
- **THEN** el sistema responde HTTP 404 con `404.Portal-Divisas-Configuraciones-Bitacora.404404` y no revela detalles internos de persistencia

### Requirement: Proteger las operaciones de auditoría

El sistema SHALL aplicar autenticación y autorización corporativa equivalente a la ruta legacy, conservar la distinción 401/403 y no registrar valores de tokens, credenciales, llaves ni headers sensibles. Los rechazos SHALL usar códigos, URLs de información y headers del contrato de Bitácora.

#### Scenario: Credencial ausente o inválida
- **WHEN** se solicita una operación protegida sin autenticación válida
- **THEN** el sistema responde HTTP 401 con `401.Portal-Divisas-Configuraciones-Bitacora.401401`, detalle público en `detalle` y no ejecuta la operación

#### Scenario: Acceso insuficiente
- **WHEN** una identidad autenticada no tiene autorización para la operación
- **THEN** el sistema responde HTTP 403 con `403.Portal-Divisas-Configuraciones-Bitacora.403403`, no consulta ni modifica datos y no expone información del evento

## ADDED Requirements

### Requirement: Envelope corporativo de Bitácora

El sistema SHALL generar códigos no `2xx` con el patrón `<status>.Portal-Divisas-Configuraciones-Bitacora.<status><status>`, reflejar el mismo valor en `info` y `x-codigo`, y usar `detalle` en singular para los mensajes públicos.

#### Scenario: Error de validación
- **WHEN** una petición incumple las validaciones públicas
- **THEN** el sistema responde HTTP 400 con `400.Portal-Divisas-Configuraciones-Bitacora.400400`, `info` correspondiente y `detalle` sin exponer secretos ni PII

#### Scenario: Error técnico
- **WHEN** una operación falla por una causa interna o indisponibilidad
- **THEN** el sistema responde HTTP 500 o 503 con el código duplicado del status, `info`, `x-codigo`, `x-mensaje`, `x-folio`, `x-info` y `x-detalle` consistentes

#### Scenario: Respuesta exitosa 2xx
- **WHEN** una operación autorizada termina con HTTP 200 o 201 y existe un cuerpo JSON
- **THEN** la respuesta omite la propiedad `codigo` y conserva el resto del envelope permitido
