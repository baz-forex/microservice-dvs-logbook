# corporate-logging Specification

## Purpose

Proveer observabilidad corporativa consistente para el framework, la aplicación y
el tráfico HTTP, con correlación verificable, persistencia operativa opcional y
protección explícita de secretos y datos personales.

## Requirements

### Requirement: Los logs de aplicación conservan el formato corporativo

El sistema SHALL emitir los logs del framework y de la aplicación con el
envelope corporativo `log_data`, incluyendo nivel, fecha, mensaje y tiempo total
cuando exista, sin crear un formato local incompatible.

#### Scenario: Log de aplicación con correlación

- **WHEN** una operación de aplicación emite un mensaje durante una solicitud HTTP
- **THEN** el registro conserva el nivel corporativo, el mensaje y el mismo identificador de correlación de la solicitud

#### Scenario: Log de arranque sin solicitud

- **WHEN** el framework emite un mensaje antes de que exista una solicitud HTTP
- **THEN** el servicio registra el evento en formato corporativo sin inventar un identificador de correlación

### Requirement: Cada solicitud HTTP produce un registro correlacionado

El sistema SHALL registrar una sola finalización por solicitud HTTP con método,
URL, status, duración, identificador de correlación y el contexto permitido de
request/response.

#### Scenario: Solicitud exitosa

- **WHEN** una ruta HTTP termina con una respuesta exitosa
- **THEN** existe un registro HTTP con método, URL, status, duración y el identificador de correlación propagado

#### Scenario: Solicitud con error

- **WHEN** una ruta HTTP termina con un error controlado o no controlado
- **THEN** existe un único registro HTTP con el status final, duración, correlación y contexto suficiente para diagnosticarlo

### Requirement: La correlación HTTP está disponible antes del registro

El sistema SHALL crear o aceptar el identificador de correlación antes de procesar
el middleware que registra la finalización HTTP, y SHALL conservarlo en la
respuesta y en los registros de la misma solicitud.

#### Scenario: Cliente envía identificador de correlación

- **WHEN** la solicitud contiene un identificador de correlación válido
- **THEN** el servicio reutiliza ese identificador en la respuesta y en los logs HTTP

#### Scenario: Cliente no envía identificador de correlación

- **WHEN** la solicitud no contiene un identificador de correlación
- **THEN** el servicio genera uno, lo devuelve en los headers contractuales y lo usa en los logs

### Requirement: Los registros no exponen información sensible

El sistema SHALL omitir o redactar tokens, credenciales, llaves, contraseñas,
headers de autenticación, PII y valores financieros sensibles en mensajes,
metadatos, request bodies y response bodies.

#### Scenario: Solicitud contiene headers sensibles

- **WHEN** una solicitud incluye headers de proxy, autorización o acceso
- **THEN** el registro no contiene sus valores reales y conserva únicamente contexto seguro permitido

#### Scenario: Cuerpo contiene un secreto

- **WHEN** el body de request o response contiene un campo sensible
- **THEN** el registro reemplaza u omite el valor sensible sin alterar el body entregado al consumidor

### Requirement: El monitoreo persistente es controlable por ambiente

El sistema SHALL activar o desactivar la persistencia y envío corporativo de
archivos según la configuración de ambiente, validando sus parámetros antes de
atender solicitudes.

#### Scenario: Monitoreo habilitado

- **WHEN** el ambiente habilita el envío corporativo y proporciona directorio temporal, límites y destino válidos
- **THEN** el servicio inicializa el monitoreo, escribe los registros temporales y puede procesar solicitudes

#### Scenario: Monitoreo deshabilitado

- **WHEN** el ambiente deshabilita explícitamente el envío corporativo
- **THEN** el servicio inicia sin timers ni envío a almacenamiento externo y conserva el registro local configurado

#### Scenario: Configuración de monitoreo inválida

- **WHEN** el ambiente habilita el monitoreo pero falta un parámetro requerido o el directorio no es utilizable
- **THEN** el arranque falla de forma visible y accionable antes de abrir el puerto

### Requirement: La integración no altera el contrato funcional

El sistema SHALL mantener las rutas, status, envelopes, headers contractuales y
datos de negocio de `Portal-Divisas`, sin duplicar eventos HTTP ni introducir
dependencias de logging en el dominio o los casos de uso.

#### Scenario: Operación de catálogo con logging habilitado

- **WHEN** una operación autorizada se ejecuta con el logger corporativo activo
- **THEN** la respuesta conserva el contrato vigente y la operación de dominio recibe los mismos datos que sin logging

#### Scenario: No se duplica un evento HTTP

- **WHEN** una solicitud termina y existe el registro corporativo de request/response
- **THEN** no se emite además un registro equivalente desde un middleware HTTP local
