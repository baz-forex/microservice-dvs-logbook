# logbook-audit Specification

## Purpose

La capability `logbook-audit` concentra el registro y la consulta de auditoría del Portal-Divisas-Configuraciones-Bitacora sin apropiarse de las bitácoras que pertenecen a otros bounded contexts. Debe permitir una migración gradual y verificable, preservando el contrato legacy y evitando que la auditoría debilite las reglas de negocio o exponga PII.

## Requirements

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

### Requirement: Respetar los gates de coexistencia

El sistema SHALL mantener la coexistencia con Java y el ownership legacy hasta que las pruebas, la seguridad, los datos y el rollback tengan aprobación explícita.

#### Scenario: Assessment sin escrituras compartidas
- **WHEN** se ejecutan actividades de assessment o shadow sin autorización de dual-write
- **THEN** el sistema no escribe duplicados ni cambia ownership, esquema, índices o validadores de la persistencia legacy

#### Scenario: Rollback aprobado
- **WHEN** un gate de latencia, error, duplicidad, PII o disponibilidad no cumple el umbral aprobado
- **THEN** el tráfico vuelve a Java mediante routing/configuración, sin borrar datos ni deshabilitar la correlación

### Requirement: Registrar eventos de auditoría

El sistema SHALL registrar un evento con identificador, módulo, usuario, acción, descripción y, cuando aplique, estado anterior y estado actual, conservando los valores como datos BSON y sin reinterpretar contenido de usuario como operadores de consulta.

#### Scenario: Registro con detalle
- **WHEN** un consumidor autorizado solicita registrar una acción con estado anterior y actual
- **THEN** el sistema persiste un evento consultable y devuelve un identificador estable para que el consumidor lo relacione con su operación

#### Scenario: Registro sin módulo válido
- **WHEN** una solicitud de registro no contiene un módulo válido
- **THEN** el sistema no crea un evento persistente ni permite usar el resultado como referencia de auditoría válida

### Requirement: Consultar eventos por filtros legacy

El sistema SHALL permitir consultar eventos por módulo, rango de fechas y usuario, ordenados del más reciente al más antiguo, conservando el envelope de Bitácora con `mensaje`, `folio`, `info`, `detalle` y `resultado` cuando correspondan.

#### Scenario: Consulta filtrada
- **WHEN** un consumidor autorizado envía módulo y filtros de fecha o usuario válidos
- **THEN** la respuesta HTTP 200 contiene los eventos en orden descendente, omite `codigo` y conserva `mensaje`, `folio` y `resultado`

#### Scenario: Consulta sin resultados
- **WHEN** los filtros válidos no encuentran eventos
- **THEN** el sistema responde HTTP 404 con `404.Portal-Divisas-Configuraciones-Bitacora.404404`, `info` compatible y `detalle` singular

### Requirement: Consultar un evento por identificador

El sistema SHALL permitir recuperar un evento individual por su identificador y
distinguir ausencia de información de un error interno mediante el envelope de
Bitácora. Cuando la operación sea exitosa, los datos funcionales de `resultado`
SHALL permanecer protegidos conforme a la política de respuestas.

#### Scenario: Evento existente
- **WHEN** un consumidor autorizado solicita un identificador existente
- **THEN** el sistema responde HTTP 200 con el evento en `resultado`
- **AND** los datos funcionales del evento permanecen cifrados con `RSA_OAEP`
- **AND** omite `codigo` y conserva legibles `mensaje`, `folio`, status y correlación

#### Scenario: Evento inexistente
- **WHEN** un consumidor autorizado solicita un identificador que no existe
- **THEN** el sistema responde HTTP 404 con `404.Portal-Divisas-Configuraciones-Bitacora.404404` y no revela detalles internos de persistencia
- **AND** no cifra los campos públicos del envelope de error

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

### Requirement: Proteger request y response por operación

Cada operación HTTP de Logbook SHALL aplicar la metadata de cifrado de su
contrato a todos los campos funcionales protegidos de request y response.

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

### Requirement: Proteger las operaciones de auditoría

El sistema SHALL aplicar autenticación y autorización corporativa equivalente a la ruta legacy, conservar la distinción 401/403 y no registrar valores de tokens, credenciales, llaves ni headers sensibles. Los rechazos SHALL usar códigos, URLs de información y headers del contrato de Bitácora.

#### Scenario: Credencial ausente o inválida
- **WHEN** se solicita una operación protegida sin autenticación válida
- **THEN** el sistema responde HTTP 401 con `401.Portal-Divisas-Configuraciones-Bitacora.401401`, detalle público en `detalle` y no ejecuta la operación

#### Scenario: Acceso insuficiente
- **WHEN** una identidad autenticada no tiene autorización para la operación
- **THEN** el sistema responde HTTP 403 con `403.Portal-Divisas-Configuraciones-Bitacora.403403`, no consulta ni modifica datos y no expone información del evento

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

### Requirement: Redactar y limitar datos sensibles

El sistema SHALL minimizar y proteger PII en eventos, respuestas, logs y
fixtures, aplicando límites de tamaño y reglas de contenido antes de persistir
datos de entrada.

#### Scenario: Payload con contenido no permitido
- **WHEN** un campo de texto o documento contiene contenido que puede alterar una consulta o excede las restricciones aprobadas
- **THEN** el sistema rechaza o limita el valor según la política aprobada y no persiste una representación interpretable como operador

#### Scenario: Registro operativo
- **WHEN** se emite un log de una operación de auditoría
- **THEN** se conservan únicamente `idCorrelacion`, operación, estado, status,
  latencia y resultado de redacción, sin incluir tokens, credenciales, PII no
  necesaria ni cuerpos sensibles completos

### Requirement: Mantener límites de ownership

El sistema SHALL tratar `MonitoreoClientes.bitacoraPortalDivisas` como la persistencia central de esta capability y SHALL acceder a bitácoras de `Middleware`, clientes, cuestionarios o beneficios únicamente mediante contratos o ACL aprobados.

#### Scenario: Consulta de datos propios
- **WHEN** una operación solicita eventos de la bitácora central
- **THEN** el sistema usa el contrato y ownership de `logbook` sin leer colecciones de otro contexto directamente

#### Scenario: Solicitud de bitácora ajena
- **WHEN** una operación requiere una bitácora cuyo ownership no pertenece a `logbook`
- **THEN** el sistema rechaza el acceso directo o lo deriva por el adaptador aprobado, dejando la dependencia explícita

### Requirement: Tolerar fallas sin alterar la operación principal

El sistema SHALL definir y aplicar una política aprobada para la falla, timeout o duplicación del registro de auditoría, de modo que una falla de bitácora no genere un bypass de autorización o de reglas de negocio.

#### Scenario: Falla al auditar una operación no crítica
- **WHEN** el registro de auditoría falla después de una operación cuyo contrato permite degradación
- **THEN** el sistema aplica la política aprobada, conserva la trazabilidad del fallo y no expone datos sensibles

#### Scenario: Auditoría requerida
- **WHEN** una operación declarada audit-required no puede generar un evento válido
- **THEN** el sistema impide completar la operación principal y devuelve un error compatible con el contrato aprobado

### Requirement: Permitir migración y rollback verificables

El sistema SHALL coexistir temporalmente con el servicio Java, permitir comparación de respuestas y efectos en modo controlado y conservar una ruta de rollback al owner legacy hasta cerrar el cutover.

#### Scenario: Comparación durante shadow
- **WHEN** una solicitud elegible se procesa en modo shadow
- **THEN** se comparan status, envelope, resultado permitido, latencia, trazas y efectos de datos sin duplicar escrituras no aprobadas

#### Scenario: Rollback
- **WHEN** los criterios de cutover incumplen el umbral aprobado
- **THEN** el tráfico vuelve al servicio Java sin perder la capacidad de diagnóstico ni cambiar ownership de datos de forma irreversible

### Requirement: Mantener Catálogos fuera de este microservicio

Este microservicio SHALL contener únicamente el módulo funcional `logbook`;
Catálogos pertenece a un servicio externo. La implementación SHALL NOT crear un
módulo local de Catálogos ni importar, reutilizar o componer código interno de
ese servicio.

#### Scenario: Composición independiente
- **WHEN** se compone el módulo `logbook`
- **THEN** sus capas pueden probarse y desplegarse sin depender del servicio externo de Catálogos ni de código local de ese contexto

#### Scenario: Sin módulo local de Catálogos
- **WHEN** se compone o despliega este microservicio
- **THEN** no se incorpora un módulo, rutas ni persistencia local de Catálogos, y esto no representa el retiro ni un cutover de su servicio propietario

### Requirement: Usar headers canónicos de Bitácora

Las operaciones de Bitácora SHALL usar `x-id-consumidor` para identificar al
consumidor y `x-id-correlacion` para correlacionar la solicitud. El header de
correlación SHALL ser opcional en entrada, sin aceptar los nombres legacy como
transporte ni cambiar la autorización o la idempotencia.

#### Scenario: Solicitud con headers canónicos

- **WHEN** una solicitud autenticada contiene `x-id-consumidor` autorizado y
  `x-id-correlacion`
- **THEN** la operación SHALL usar esos valores para autorización y
  correlación, sin leer headers legacy

#### Scenario: Correlación ausente

- **WHEN** una solicitud autenticada contiene `x-id-consumidor` autorizado
  pero no contiene `x-id-correlacion`
- **THEN** el servicio SHALL generar una correlación en la frontera y SHALL
  propagarla como `x-id-correlacion`

#### Scenario: Identificador de consumidor legacy sin el canónico

- **WHEN** una solicitud contiene `consumerId` sin `x-id-consumidor`
- **THEN** el servicio SHALL rechazarla y SHALL NOT ejecutar la operación de
  Bitácora

#### Scenario: Correlación legacy sin la canónica

- **WHEN** una solicitud autorizada contiene `x-correlation-id` pero no
  contiene `x-id-correlacion`
- **THEN** el servicio SHALL ignorar el valor legacy, generar una correlación
  canónica y propagarla como `x-id-correlacion`; el header
  legacy SHALL NOT sustituir al canónico ni impedir la operación

#### Scenario: Headers de solicitud o traza no soportados

- **WHEN** una solicitud contiene `x-id-solicitud` o `x-id-traza`
- **THEN** el servicio SHALL ignorar o eliminar esos headers y SHALL NOT
  generarlos, propagarlos, devolverlos ni usarlos para autorización,
  correlación u observabilidad

### Requirement: Persistir identificadores canónicos

Los nuevos eventos SHALL persistir únicamente `idConsumidor` e
`idCorrelacion` como campos técnicos de consumidor y correlación.

#### Scenario: Nuevo evento con contexto autorizado

- **WHEN** un consumidor autorizado registra un evento válido
- **THEN** el documento SHALL contener `idConsumidor` e `idCorrelacion` y SHALL
  NOT contener `consumerId` ni `correlationId`

#### Scenario: Documento sin campos canónicos

- **WHEN** una consulta encuentra un documento que sólo contiene campos
  legacy de consumidor o correlación
- **THEN** el documento SHALL quedar fuera del resultado de las operaciones
  nuevas de NestJS

#### Scenario: Unicidad por consumidor canónico

- **WHEN** dos registros usan el mismo `idConsumidor` y la misma
  `claveIdempotencia`
- **THEN** el segundo registro SHALL responder HTTP 409 y SHALL NOT crear otra
  escritura

### Requirement: Administrar estados y motivos de coordinación en español de México

El sistema SHALL manejar y exponer en español de México los estados, motivos y resultados de reconciliación de la coordinación de auditoría, y SHALL persistir en español los estados y motivos en `operacionesAuditoria` y en cada transición del historial.

#### Scenario: Estados actuales de una operación

- **WHEN** una operación de coordinación se crea, transiciona, consulta o devuelve en una respuesta
- **THEN** `estadoAuditoria` usa únicamente `INICIADA`, `PENDIENTE`, `CONFIRMADA`, `CANCELADA`, `EXPIRADA`, `REQUIERE_RECONCILIACION` o `INCONSISTENTE`, y `estadoCambio` usa únicamente `CAMBIO_PENDIENTE`, `CAMBIO_CONFIRMADO` o `CAMBIO_CANCELADO`

#### Scenario: Persistencia de estados y motivos

- **WHEN** una operación o transición se escribe en `MonitoreoClientes.operacionesAuditoria`
- **THEN** `estadoAuditoria`, `estadoCambio`, `historialTransiciones.estadoAnterior`, `historialTransiciones.estadoNuevo` y `historialTransiciones.motivo` contienen valores en español de México y no contienen los valores ingleses anteriores

#### Scenario: Motivos de transición

- **WHEN** una operación se prepara, confirma, cancela, expira o reconcilia
- **THEN** el motivo guardado en el historial usa el vocabulario contractual en español, incluyendo `RESERVA_CREADA`, `CAMBIO_APLICADO`, `CAMBIO_NO_APLICADO`, `DUPLICADO_SIN_CAMBIO`, `VALIDACION_NEGOCIO`, `RESERVA_EXPIRADA`, `RESULTADO_DESCONOCIDO` y `RESULTADO_INCONSISTENTE`, según corresponda

#### Scenario: Resultado de reconciliación en español

- **WHEN** un consumidor envía `resultado` al endpoint de reconciliación
- **THEN** el sistema acepta únicamente `APLICADO`, `NO_APLICADO`, `DESCONOCIDO` o `INCONSISTENTE` y rechaza los valores ingleses anteriores sin aliases

#### Scenario: Lectura de registros fuera del conjunto soportado

- **WHEN** el repositorio encuentra un registro de coordinación cuyos estados o motivos no cumplen los valores soportados en español
- **THEN** el sistema no lo transforma ni lo devuelve como si fuera un registro válido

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

### Requirement: Conservar la superficie legacy durante la coordinación

El sistema SHALL agregar la coordinación sin retirar ni cambiar el comportamiento contractual de las consultas legacy ni del registro simple de eventos.

#### Scenario: Consulta legacy durante la coordinación
- **WHEN** un consumidor autorizado invoca `POST /api/bitacora` o `GET /api/bitacora/:idBitacora`
- **THEN** el sistema conserva método, casing, filtros, orden, envelope, status y reglas de paridad Java/Bruno vigentes

#### Scenario: Registro simple repetido
- **WHEN** un consumidor autorizado repite `POST /interno/eventos-de-auditoria` con una clave ya registrada
- **THEN** el sistema conserva el `409` histórico y no lo interpreta como repetición compatible de una transición coordinada

### Requirement: Mantener el ownership de persistencia

El sistema SHALL mantener el evento histórico en la base `MonitoreoClientes`, colección `bitacoraPortalDivisas`, y la coordinación en su colección `operacionesAuditoria`, sin permitir acceso directo del consumidor a MongoDB o DocumentDB.

#### Scenario: Consumidor usa el contrato interno
- **WHEN** un consumidor necesita reservar, confirmar, cancelar, consultar o reconciliar
- **THEN** usa las rutas autorizadas de Bitácora y no consulta ni escribe las colecciones centrales directamente

#### Scenario: Solicitud de colección ajena
- **WHEN** una operación intenta leer o escribir una colección fuera del ownership de Logbook
- **THEN** el sistema rechaza el acceso o lo deriva por un adaptador/ACL aprobado sin mezclar modelos de bounded contexts

### Requirement: Aplicar política de auditoría sin bypass

El sistema SHALL distinguir `AUDITORIA_OBLIGATORIA`, `AUDITORIA_DEGRADABLE` y `SIN_AUDITORIA`, sin permitir éxito definitivo de una operación obligatoria mientras la auditoría permanezca incierta.

#### Scenario: Auditoría obligatoria no confirmada
- **WHEN** una operación declarada `AUDITORIA_OBLIGATORIA` termina en timeout, indisponibilidad o `REQUIERE_RECONCILIACION`
- **THEN** el consumidor no responde éxito definitivo del cambio y conserva la evidencia para reconciliar

#### Scenario: Auditoría degradable
- **WHEN** una operación declarada `AUDITORIA_DEGRADABLE` no puede confirmar la auditoría
- **THEN** aplica la degradación aprobada con alerta y trazabilidad, sin omitir autorización ni ocultar el fallo

### Requirement: Mantener gates de cutover y rollback

El sistema SHALL conservar la coexistencia con Java y una ruta de rollback hasta aprobar seguridad, datos, pruebas, observabilidad y operación.

#### Scenario: Gate de cutover incumplido
- **WHEN** una prueba contractual, de seguridad, duplicidad, PII, latencia o disponibilidad queda fuera del umbral aprobado
- **THEN** se deshabilita la coordinación nueva o se devuelve el tráfico al owner aprobado sin borrar ni transformar documentos
