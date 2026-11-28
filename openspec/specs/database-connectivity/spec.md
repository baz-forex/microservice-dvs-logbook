# Database Connectivity Specification

## Purpose

Permite que el microservicio seleccione por configuración una única conexión activa de persistencia para sus catálogos, usando MongoDB o AWS DocumentDB sin cambiar el código de la aplicación.

## Requirements

### Requirement: Selección del motor de persistencia

El servicio SHALL seleccionar el motor de persistencia activo mediante una variable de ambiente con los valores `mongodb` o `documentdb`, y SHALL conservar MongoDB como valor predeterminado para mantener compatibilidad con ejecuciones existentes.

#### Scenario: MongoDB seleccionado

- **WHEN** el motor configurado es `mongodb` y existen `MONGO_URI` y `CATALOGS_DB`
- **THEN** el servicio SHALL iniciar usando el repositorio MongoDB y esa base de datos

#### Scenario: DocumentDB seleccionado

- **WHEN** el motor configurado es `documentdb` y existe la configuración corporativa de DocumentDB
- **THEN** el servicio SHALL iniciar usando el adaptador AWS DocumentDB

#### Scenario: Motor no soportado

- **WHEN** la variable de selección contiene un valor distinto de `mongodb` o `documentdb`
- **THEN** el servicio SHALL rechazar el inicio con un error de configuración explícito

### Requirement: Configuración de MongoDB

Cuando MongoDB sea el motor activo, el servicio SHALL obtener la URI desde `MONGO_URI` y el nombre de la base desde `CATALOGS_DB`, sin requerir variables de DocumentDB.

#### Scenario: Configuración MongoDB incompleta

- **WHEN** MongoDB está seleccionado y falta `MONGO_URI` o `CATALOGS_DB`
- **THEN** el servicio SHALL rechazar el inicio antes de atender solicitudes

### Requirement: Configuración corporativa de DocumentDB

Cuando DocumentDB sea el motor activo, el servicio SHALL usar las variables corporativas `DOCUMENT_DB_DATABASE`, `DOCUMENT_DB_CONNECTION_ATTEMPTS`, `DOCUMENT_DB_CONNECTION_TIMEOUT`, `DOCUMENT_DB_CERTIFICATED_NAME`, `DOCUMENT_DB_CREDENTIALS_SECRET` y `DOCUMENT_DB_URI`, respetando el contrato de `@gs/documentdb`.

#### Scenario: Configuración DocumentDB válida

- **WHEN** DocumentDB está seleccionado y las variables corporativas requeridas están disponibles
- **THEN** el servicio SHALL delegar la creación de la conexión al módulo corporativo y SHALL usar sus mecanismos de credenciales y certificado

#### Scenario: Configuración DocumentDB incompleta

- **WHEN** DocumentDB está seleccionado y falta una variable corporativa requerida
- **THEN** el servicio SHALL rechazar el inicio con un error que identifique la configuración faltante

### Requirement: Una única persistencia activa

El servicio SHALL registrar únicamente el repositorio correspondiente al motor seleccionado y SHALL dirigir las operaciones de catálogo a ese repositorio durante toda la ejecución.

#### Scenario: Cambio de motor entre ejecuciones

- **WHEN** el servicio se reinicia con un motor distinto y la configuración de ese motor es válida
- **THEN** las operaciones posteriores SHALL usar exclusivamente el nuevo motor sin modificar endpoints, payloads ni nombres de colecciones

#### Scenario: Almacenamiento en memoria para pruebas

- **WHEN** `USE_IN_MEMORY=true` o el entorno de ejecución es `test`
- **THEN** el servicio SHALL usar el repositorio en memoria y SHALL evitar conexiones externas, independientemente del motor configurado
