# Spec Delta

## Purpose

Proveer una composición transversal única para las capacidades HTTP, proxy, crypto y persistencia compartida del microservicio, manteniendo aislada la lógica de negocio de las dependencias de NestJS, seguridad y base de datos.

## ADDED Requirements

### Requirement: Las integraciones transversales están disponibles desde la composición común

El sistema SHALL registrar una composición común única que permita a los módulos funcionales utilizar HTTP, proxy corporativo, crypto y extensiones Mongoose sin registrar duplicadamente esas integraciones.

#### Scenario: Un módulo funcional usa una integración transversal

- **WHEN** un módulo funcional requiere el cliente HTTP, un servicio proxy, un servicio crypto o una extensión Mongoose
- **THEN** puede resolver la integración mediante la composición común registrada en la aplicación

#### Scenario: La aplicación se inicializa con la composición común

- **WHEN** la aplicación inicia con una configuración válida
- **THEN** registra las integraciones transversales una sola vez y no crea controladores de negocio dentro de la composición común

### Requirement: Los consumos HTTP permanecen fuera del dominio

El sistema SHALL permitir que los adaptadores de infraestructura consuman APIs HTTP mediante una integración transversal, sin que entidades, modelos, puertos de dominio o casos de uso importen NestJS, Express, Axios o detalles de transporte.

#### Scenario: Un adaptador de infraestructura consume una API externa

- **WHEN** una operación requiere invocar una dependencia HTTP
- **THEN** la llamada ocurre en infraestructura y el resultado se traduce al puerto o modelo esperado por la aplicación

#### Scenario: El dominio ejecuta una operación de catálogo

- **WHEN** un caso de uso de catálogo procesa una solicitud
- **THEN** no depende directamente de un cliente HTTP ni de una implementación concreta de infraestructura

### Requirement: Proxy y crypto conservan la frontera de seguridad de catálogos

El sistema SHALL mantener la autenticación del proxy y el cifrado corporativo como responsabilidades de presentación e infraestructura, conservando los envelopes y estados del contrato `Portal-Divisas`.

#### Scenario: Una solicitud de catálogo no tiene token de proxy

- **WHEN** se invoca una operación de catálogo sin el token de proxy requerido
- **THEN** la solicitud se rechaza con HTTP 401 antes de ejecutar el caso de uso

#### Scenario: Una solicitud cifrada autorizada llega al controlador

- **WHEN** una solicitud contiene credenciales válidas y valores cifrados conforme al contrato
- **THEN** la presentación entrega valores descifrados al caso de uso y cifra los campos protegidos de la respuesta sin cambiar su envelope

### Requirement: La extensión Mongoose no mezcla bounded contexts

El sistema SHALL conservar los esquemas y documentos de persistencia dentro de sus módulos funcionales o adaptadores, sin registrar modelos de catálogo ni exponer documentos Mongoose al dominio desde la composición común.

#### Scenario: Un módulo funcional registra un modelo de persistencia

- **WHEN** un bounded context necesita un modelo Mongoose
- **THEN** registra su esquema en su propio módulo y mantiene el mapeo explícito hacia el dominio

#### Scenario: La composición común se inicializa

- **WHEN** se registra la extensión Mongoose común
- **THEN** no crea esquemas de negocio ni altera la selección activa entre MongoDB, DocumentDB o memoria
