# common-module-runtime Specification

## Purpose

Proveer una composición transversal única para las capacidades HTTP, proxy, crypto y persistencia compartida del microservicio, manteniendo aislada la lógica de negocio de las dependencias de NestJS, seguridad y base de datos.

## Requirements

### Requirement: Las integraciones transversales están disponibles desde la composición común

El sistema SHALL registrar una composición transversal única que permita a los módulos funcionales utilizar HTTP, proxy corporativo, crypto, serialización de respuestas y cache local sin registrar duplicadamente esas integraciones.

#### Scenario: Un módulo funcional usa una integración transversal

- **WHEN** un módulo funcional requiere el cliente HTTP, un servicio proxy, un servicio crypto, serialización de salida o cache local
- **THEN** puede resolver la capacidad mediante la composición común registrada en la aplicación

#### Scenario: La aplicación se inicializa con la composición común

- **WHEN** la aplicación inicia con una configuración válida
- **THEN** registra las integraciones transversales una sola vez, aplica el formato uniforme a las respuestas HTTP y no crea controladores de negocio dentro de la composición común

#### Scenario: Una entrada de cache expira

- **WHEN** una entrada permanece almacenada más allá de su tiempo de vida configurado
- **THEN** una lectura posterior no devuelve el valor expirado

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

### Requirement: Las respuestas exitosas usan un envelope transversal

El sistema SHALL envolver cada respuesta HTTP exitosa con un mensaje de éxito, un folio de correlación y el resultado original cuando exista, sin exponer valores de headers o credenciales en el envelope.

#### Scenario: Un endpoint devuelve datos

- **WHEN** una solicitud autorizada termina con un resultado de datos
- **THEN** la respuesta contiene `mensaje`, `folio` y `resultado`, y el folio corresponde al identificador de correlación de la solicitud

#### Scenario: Un endpoint no devuelve datos

- **WHEN** una solicitud autorizada termina sin resultado
- **THEN** la respuesta contiene `mensaje` y `folio`, sin inventar un valor para `resultado`

### Requirement: Las respuestas se serializan con las reglas configuradas

El sistema SHALL aplicar las reglas de serialización configuradas a las respuestas HTTP antes de enviarlas al consumidor.

#### Scenario: Una respuesta contiene propiedades excluibles

- **WHEN** una respuesta contiene propiedades que las reglas de serialización excluyen
- **THEN** esas propiedades no se publican en la respuesta HTTP
