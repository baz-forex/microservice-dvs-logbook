# corporate-observability Specification

## Purpose

Define la observabilidad corporativa segura de Bitácora: logs con formato y
monitoreo corporativos, redacción defensiva de datos sensibles y un único
contexto de correlación basado en `x-id-correlacion`.

## Requirements

### Requirement: Usar observabilidad corporativa segura

El sistema SHALL emitir los logs de framework, aplicación y HTTP mediante el
formato corporativo configurado, sin habilitar debug de persistencia ni fallar
silenciosamente hacia un logger no controlado.

#### Scenario: Log de aplicación
- **WHEN** una operación de Bitácora emite un log
- **THEN** el registro SHALL usar el formato corporativo y conservar sólo los metadatos permitidos

#### Scenario: Error de inicialización
- **WHEN** falla la inicialización del monitoreo, directorio temporal o configuración corporativa
- **THEN** el servicio SHALL detener el arranque con un error accionable y SHALL NOT activar un fallback inseguro

#### Scenario: Consulta de persistencia
- **WHEN** MongoDB o DocumentDB ejecuta una operación
- **THEN** el sistema SHALL NOT registrar queries, documentos BSON ni valores de filtros completos

### Requirement: Minimizar los logs HTTP

El sistema SHALL registrar únicamente la información HTTP necesaria para
operación y diagnóstico, excluyendo headers completos, cuerpos completos y
respuestas sensibles.

#### Scenario: Solicitud HTTP exitosa
- **WHEN** una solicitud termina con cualquier status HTTP
- **THEN** el log SHALL conservar como máximo operación, URL normalizada, status, latencia y correlación

#### Scenario: Header o cuerpo sensible
- **WHEN** una solicitud o respuesta contiene credenciales, tokens, PII, cookies, llaves o datos financieros
- **THEN** esos valores SHALL omitirse o sustituirse por un marcador de redacción antes de emitir el log

#### Scenario: Mensaje de dependencia sensible
- **WHEN** una dependencia corporativa emite un mensaje con headers, llaves o respuestas de seguridad
- **THEN** el logger SHALL bloquear o redactar el contenido sensible y SHALL NOT publicarlo en consola ni archivo temporal

### Requirement: No mantener métricas operativas locales

El sistema SHALL NOT mantener un colector local en memoria para acumular métricas
operativas ni exponer snapshots de ese estado como parte del servicio.

#### Scenario: Solicitud HTTP procesada
- **WHEN** una solicitud termina su procesamiento
- **THEN** el sistema SHALL emitir únicamente los logs corporativos previstos y SHALL NOT acumular una métrica en memoria del proceso

#### Scenario: Monitoreo corporativo
- **WHEN** se habilita el monitoreo corporativo configurado
- **THEN** el sistema SHALL usar el mecanismo corporativo existente sin crear un colector local alternativo

### Requirement: Sanitizar metadata estructurada

El sistema SHALL sanitizar metadata de aplicación antes de serializarla como log,
incluso cuando el adapter la convierta en una cadena JSON.

#### Scenario: Metadata permitida
- **WHEN** un caso de uso emite operación, estado, duración, resultado o tipo de error
- **THEN** el log SHALL conservar únicamente esos metadatos operativos permitidos

#### Scenario: Metadata sensible
- **WHEN** la metadata contiene tokens, consumidores, usuarios, snapshots, credenciales o PII
- **THEN** el logger SHALL eliminar o reemplazar esos valores antes de serializar el mensaje

### Requirement: Mantener una sola correlación HTTP

El sistema SHALL aceptar y propagar únicamente `x-id-correlacion` como header de
correlación, generándolo cuando no sea enviado por el consumidor.

#### Scenario: Correlación recibida
- **WHEN** una solicitud contiene `x-id-correlacion`
- **THEN** el sistema SHALL usar el valor validado como contexto de la solicitud y como `folio` cuando corresponda

#### Scenario: Correlación ausente
- **WHEN** una solicitud autenticada no contiene `x-id-correlacion`
- **THEN** el sistema SHALL generar una correlación, usarla para la solicitud y propagarla como `x-id-correlacion`

#### Scenario: Header de solicitud o traza no reconocido
- **WHEN** una solicitud contiene `x-id-solicitud` o `x-id-traza`
- **THEN** el sistema SHALL ignorar o eliminar esos headers, SHALL NOT generar equivalentes y SHALL NOT incluirlos en respuestas, logs ni otra salida de observabilidad
