# environment-validation Specification

## Purpose

Definir el comportamiento observable para cargar, validar, normalizar y
rechazar de forma segura la configuración de ambiente antes de que el
microservicio atienda solicitudes.

## Requirements

### Requirement: El servicio valida el ambiente antes de iniciar

El servicio SHALL validar las variables de ambiente antes de abrir el puerto y
SHALL rechazar el arranque cuando una variable obligatoria o su formato sea
inválido.

#### Scenario: Ambiente válido

- **WHEN** las variables requeridas del camino activo están presentes y tienen
  formatos válidos
- **THEN** el servicio puede iniciar y sus consumidores reciben configuración
  normalizada

#### Scenario: Variable obligatoria ausente

- **WHEN** falta una variable obligatoria
- **THEN** el proceso rechaza el arranque antes de atender solicitudes e
  identifica la variable faltante

### Requirement: El contrato del servidor conserva un puerto configurable

El servicio SHALL requerir `MICROSERVICE_PORT` como un puerto TCP válido y
SHALL validar `MICROSERVICE_URL`, `NODE_ENV`, `MICROSERVICE_PREFIX` y
`MICROSERVICE_VERSION` sin asumir un puerto fijo.

#### Scenario: Puerto válido

- **WHEN** `MICROSERVICE_PORT` contiene un puerto válido
- **THEN** el servicio usa ese puerto para escuchar

#### Scenario: Puerto ausente o inválido

- **WHEN** `MICROSERVICE_PORT` falta, no es numérico o está fuera del rango
  TCP válido
- **THEN** el arranque falla antes de `listen`

#### Scenario: Entorno o URL inválidos

- **WHEN** `NODE_ENV` está fuera de `development`, `test`, `production` o
  `staging`, o `MICROSERVICE_URL` no es una URL válida
- **THEN** el arranque falla con un error de configuración

### Requirement: La persistencia valida solamente el motor activo

El servicio SHALL exigir la configuración de MongoDB cuando el motor activo sea
`mongodb`, SHALL exigir la configuración corporativa de DocumentDB cuando sea
`documentdb` y SHALL omitir ambas conexiones en memoria o pruebas.

#### Scenario: MongoDB activo

- **WHEN** `DATABASE_ENGINE=mongodb` y existen `MONGO_URI` y `CATALOGS_DB`
- **THEN** el servicio acepta la configuración sin exigir variables de
  DocumentDB

#### Scenario: DocumentDB activo

- **WHEN** `DATABASE_ENGINE=documentdb` y existen
  `DOCUMENT_DB_DATABASE`, `DOCUMENT_DB_CONNECTION_ATTEMPTS`,
  `DOCUMENT_DB_CONNECTION_TIMEOUT`, `DOCUMENT_DB_CERTIFICATED_NAME`,
  `DOCUMENT_DB_CREDENTIALS_SECRET` y `DOCUMENT_DB_URI`
- **THEN** el servicio acepta la configuración con los nombres corporativos
  vigentes

#### Scenario: Memoria o pruebas

- **WHEN** `USE_IN_MEMORY=true` o `NODE_ENV=test`
- **THEN** el servicio no exige configuración de persistencia externa ni abre
  una conexión externa

### Requirement: Los caminos productivos declaran sus dependencias corporativas

El servicio SHALL validar las variables requeridas por los caminos productivos
de proxy, seguridad y criptografía, SHALL conservar los aliases legacy de
headers y SHALL exigir las variables de monitoreo cuando el envío no esté
deshabilitado explícitamente.

#### Scenario: Proxy y criptografía productivos

- **WHEN** un ambiente productivo habilita los módulos corporativos y carece de
  una variable requerida de proxy, seguridad o criptografía
- **THEN** el arranque falla antes de atender solicitudes

#### Scenario: Alias legacy de headers

- **WHEN** se configura un nombre legacy de header y no existe el nombre
  canónico equivalente
- **THEN** el servicio conserva el alias como nombre efectivo para
  Portal-Divisas

#### Scenario: Monitoreo explícitamente deshabilitado

- **WHEN** `AWS_LOG_ENABLED` contiene exactamente la cadena `false`
- **THEN** el servicio no registra el módulo de monitoreo ni exige `AWS_LOG_REGION`, `AWS_LOG_BUCKET`, `AWS_LOG_PREFIX`, `AWS_LOG_MAX_SIZE` o `TEMP_FILES_PATH`

#### Scenario: Monitoreo habilitado

- **WHEN** `AWS_LOG_ENABLED` no contiene exactamente la cadena `false`, incluido cuando está ausente o contiene `true`
- **THEN** `AWS_LOG_REGION`, `AWS_LOG_BUCKET`, `AWS_LOG_PREFIX`, `AWS_LOG_MAX_SIZE` y `TEMP_FILES_PATH` deben estar configuradas y ser utilizables

#### Scenario: Intervalo de carga con default corporativo

- **WHEN** el monitoreo está habilitado y `AWS_LOG_UPLOAD_INTERVAL` está ausente
- **THEN** el servicio usa el intervalo default documentado por el paquete corporativo sin tratarlo como credencial

### Requirement: Los valores se normalizan y conservan defaults documentados

El servicio SHALL convertir puertos y números a sus tipos operativos, SHALL
restringir `DATABASE_ENGINE` a `mongodb` o `documentdb`, SHALL aplicar defaults
documentados únicamente para valores opcionales y SHALL exigir los doce nombres
`CATALOG_*_COLLECTION` mediante `str()` sin default. También SHALL conservar
variables desconocidas sin tratarlas como contrato validado.

#### Scenario: Número válido como texto

- **WHEN** una variable numérica contiene texto que representa un número válido
- **THEN** los consumidores reciben el valor normalizado como número

#### Scenario: Motor no soportado

- **WHEN** `DATABASE_ENGINE` contiene un valor distinto de `mongodb` o
  `documentdb`
- **THEN** el arranque falla con un error explícito de configuración

#### Scenario: Variable desconocida

- **WHEN** el ambiente incluye una variable no registrada
- **THEN** el servicio no la rechaza automáticamente ni la considera parte del
  contrato validado

### Requirement: Los errores de configuración no exponen información sensible

El servicio SHALL reportar nombres de variables y reglas incumplidas sin
registrar valores de secretos, llaves, tokens, credenciales, headers reales o
PII.

#### Scenario: Secreto faltante o inválido

- **WHEN** una variable sensible falta o tiene formato inválido
- **THEN** el error permite identificar la configuración incumplida sin incluir
  su contenido

#### Scenario: Arranque rechazado

- **WHEN** la validación detiene el proceso
- **THEN** no se registra el mapa completo de ambiente ni se inicia el servidor
