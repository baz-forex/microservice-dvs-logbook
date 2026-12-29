# Microservice DVS LogBook

Microservicio NestJS para la bitácora de Divisas, compatible con el contrato
legacy de `Portal-Divisas`.

## Requisitos

| Requisito              | Detalle                                             |
| ---------------------- | --------------------------------------------------- |
| Node.js                | Versión exacta `v26.12.1`.                          |
| pnpm                   | Versión `12.5.1`.                                   |
| NestJS                 | Versión mayor `v11.x`.                              |
| Base de datos          | MongoDB o AWS DocumentDB cuando no se use memoria.  |
| AWS CLI y CodeArtifact | Requeridos para instalar las dependencias privadas. |

Las versiones de Node.js y pnpm están fijadas en `package.json`. La versión de
Node.js también está declarada en `.nvmrc` y `.node-version`. Las dependencias
del núcleo de NestJS y el CLI (`@nestjs/common`, `@nestjs/core`,
`@nestjs/platform-express`, `@nestjs/mongoose`, `@nestjs/swagger` y
`@nestjs/cli`) se mantienen en la línea mayor `11.x`; los módulos
complementarios conservan sus propias versiones compatibles.
La configuración `nodeVersion` y `engineStrict` de `pnpm-workspace.yaml` impide
instalar el proyecto con otra versión de Node.js.

## Instalación

```bash
nvm use
cp .env.example .env
```

Antes de instalar, verifica las versiones:

```bash
node --version  # v26.12.1
pnpm --version  # 12.5.1
```

El script requiere AWS CLI, un perfil AWS con acceso de lectura al repositorio
corporativo de CodeArtifact y pnpm `12.5.1`. Configura primero tus credenciales
AWS mediante el mecanismo aprobado para tu ambiente; no las guardes en el
repositorio ni en `.env`.

Ejecuta el flujo de instalación desde la raíz del proyecto:

```bash
./downloadeps.sh
```

Si el sistema reporta que el script no tiene permisos de ejecución, habilítalos
una sola vez y vuelve a ejecutarlo:

```bash
chmod +x downloadeps.sh
./downloadeps.sh
```

`downloadeps.sh` obtiene temporalmente el endpoint y el token de CodeArtifact,
genera un `.npmrc` con permisos restringidos, ejecuta `pnpm install` y restaura
o elimina ese archivo al finalizar. Si necesitas usar otro perfil o región,
puedes proporcionarlos sin modificar el script:

```bash
AWS_PROFILE=<perfil-aws> AWS_REGION=<region-aws> ./downloadeps.sh
```

No uses `pnpm install` directamente: omitirías la configuración temporal del
registro privado y la limpieza automática de credenciales.

## Configuración y levantamiento del servicio

Configura estas variables en `.env` para definir el puerto, la URL base y el
prefijo global de las rutas:

| Variable               | Valor de ejemplo                           | Descripción                                 |
| ---------------------- | ------------------------------------------ | ------------------------------------------- |
| `MICROSERVICE_PORT`    | `5051`                                     | Puerto local donde escucha el servicio.     |
| `MICROSERVICE_PREFIX`  | `/portal-divisas/configuraciones/bitacora` | Prefijo global de las URLs.                 |
| `MICROSERVICE_URL`     | `http://localhost:5051`                    | URL base del servicio.                      |
| `MICROSERVICE_VERSION` | `1`                                        | Versión que forma parte del prefijo global. |

Ejemplo:

```dotenv
# RUTA DEL MICROSERVICIO
MICROSERVICE_PORT=5051
MICROSERVICE_PREFIX=/portal-divisas/configuraciones/bitacora
MICROSERVICE_URL=http://localhost:5051
# MICROSERVICE_URL=https://coinshop-backend-dev.admin-proyectocoinpro.com
MICROSERVICE_VERSION=1
```

Para levantar el servicio en modo desarrollo:

```bash
pnpm start:dev
```

## Configuración

En el modo normal, la aplicación también requiere la configuración de la base de
datos activa.

### Desarrollo con memoria

Útil para pruebas locales sin una base de datos:

```dotenv
NODE_ENV=development
USE_IN_MEMORY=true
```

También se activa automáticamente cuando `NODE_ENV=test`.

### MongoDB

```dotenv
NODE_ENV=development
DATABASE_ENGINE=mongodb
MONGO_URI=mongodb://localhost:27019
LOGBOOK_DB=MonitoreoClientes
LOGBOOK_COLLECTION=bitacoraPortalDivisas
LOGBOOK_COORDINATION_COLLECTION=operacionesAuditoria
# Solo desarrollo/pruebas; usa identificadores sintéticos, no valores de ambientes reales.
LOGBOOK_ALLOWED_CONSUMERS=<consumer-id-aprobado>
```

`LOGBOOK_COLLECTION` identifica la colección histórica de eventos finales y
`LOGBOOK_COORDINATION_COLLECTION` identifica la colección de reservas,
idempotencia, estados e historial. Ambas pertenecen a `LOGBOOK_DB`; por ejemplo,
la configuración anterior representa:

```text
MonitoreoClientes.bitacoraPortalDivisas
MonitoreoClientes.operacionesAuditoria
```

### DocumentDB

Selecciona el motor `documentdb` y configura las siguientes variables:

| Variable                          | Descripción                                                              |
| --------------------------------- | ------------------------------------------------------------------------ |
| `DATABASE_ENGINE`                 | Debe tener el valor `documentdb`.                                        |
| `DOCUMENT_DB_URI`                 | URI de conexión al clúster DocumentDB.                                   |
| `DOCUMENT_DB_DATABASE`            | Nombre de la base de datos de Bitácora.                                  |
| `DOCUMENT_DB_CREDENTIALS_SECRET`  | Referencia al secreto de credenciales que resolverá el rol AWS asignado. |
| `DOCUMENT_DB_CERTIFICATED_NAME`   | Nombre del certificado utilizado por la conexión.                        |
| `DOCUMENT_DB_CONNECTION_ATTEMPTS` | Número de intentos de conexión.                                          |
| `DOCUMENT_DB_CONNECTION_TIMEOUT`  | Tiempo de espera de la conexión.                                         |

Ejemplo mínimo:

```dotenv
DATABASE_ENGINE=documentdb
LOGBOOK_DB=MonitoreoClientes
LOGBOOK_COLLECTION=bitacoraPortalDivisas
LOGBOOK_COORDINATION_COLLECTION=operacionesAuditoria
DOCUMENT_DB_URI=<uri-del-cluster>
DOCUMENT_DB_DATABASE=<nombre-de-la-base>
DOCUMENT_DB_CREDENTIALS_SECRET=<secreto-en-secrets-manager>
DOCUMENT_DB_CERTIFICATED_NAME=<nombre-del-certificado>
DOCUMENT_DB_CONNECTION_ATTEMPTS=<intentos>
DOCUMENT_DB_CONNECTION_TIMEOUT=<timeout>
```

La validación local no sustituye la comprobación de red, certificados, secretos
y permisos contra un clúster real. Consulta la
[guía de validación operativa de DocumentDB](docs/operations/documentdb-validation.md)
antes de un despliegue.

Los nombres de las colecciones tienen valores legacy por defecto y pueden
sobrescribirse mediante `.env.example`.

## Ejecución

### Comandos

| Comando      | Descripción                                             |
| ------------ | ------------------------------------------------------- |
| `pnpm build` | Compila `src` y genera la salida en `dist/`.            |
| `pnpm start` | Ejecuta la aplicación compilada. Requiere `pnpm build`. |

### Rutas operativas

Las URLs se construyen a partir de `MICROSERVICE_URL`,
`MICROSERVICE_PREFIX` y `MICROSERVICE_VERSION`.

| Servicio          | Método | Ruta sin prefijo   | Ruta local configurada                                     |
| ----------------- | ------ | ------------------ | ---------------------------------------------------------- |
| Health            | GET    | `/v1/health`       | `/portal-divisas/configuraciones/bitacora/v1/health`       |
| Status            | GET    | `/v1/status`       | `/portal-divisas/configuraciones/bitacora/v1/status`       |
| Swagger UI        | GET    | `/v1/swagger`      | `/portal-divisas/configuraciones/bitacora/v1/swagger`      |
| Documento OpenAPI | GET    | `/v1/swagger-json` | `/portal-divisas/configuraciones/bitacora/v1/swagger-json` |

Health y Status son comprobaciones básicas; no validan la conectividad con
MongoDB, DocumentDB ni servicios externos.

## Logging, correlación y monitoreo

**Estrategia de observabilidad y contrato:** **APROBADA** el 10/12/2026. La
aprobación estratégica no sustituye los gates de habilitación operativa.

| Área                  | Configuración o comportamiento                                                                                                             |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Registro HTTP         | Las solicitudes se registran con el formato corporativo de `@gs/logger` y `express-winston`.                                               |
| Correlación           | El middleware acepta `x-id-correlacion`, lo genera cuando falta y sólo lo propaga como `x-id-correlacion`.                                 |
| Envelope de respuesta | El identificador se incluye como `folio` cuando corresponde.                                                                               |
| Redacción             | Headers, cuerpos y respuestas pasan por un filtro de redacción.                                                                            |
| Datos excluidos       | No se registran valores de `token`, `x-id-acceso`, `x-id-consumidor`, `idConsumidor`, credenciales, llaves, PII ni otros campos sensibles. |

El transporte canónico de Bitácora usa únicamente `x-id-consumidor` y
`x-id-correlacion`. Los nombres legacy sólo se conservan como evidencia
histórica: no hay fallback, alias, dual-write ni backfill.
Este microservicio recibe solicitudes directas y no implementa un gateway local.

### Monitoreo corporativo

| Variable o condición                        | Comportamiento                                                                                                                               |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `AWS_LOG_ENABLED=false`                     | Deshabilita `MonitoringModule` y permite trabajar localmente sin configuración de envío a AWS.                                               |
| Variable omitida o con cualquier otro valor | Habilita el monitoreo y requiere `AWS_LOG_REGION`, `AWS_LOG_BUCKET`, `AWS_LOG_PREFIX`, `AWS_LOG_MAX_SIZE` y un `TEMP_FILES_PATH` utilizable. |
| `AWS_LOG_UPLOAD_INTERVAL`                   | Opcional; usa `10000` milisegundos por defecto.                                                                                              |
| `LOG_LEVEL`                                 | Opcional; usa `info` por defecto.                                                                                                            |

Consulta la [guía de integración del logger](docs/winston-logger-integration.md)
y la [validación de variables de ambiente](docs/validacion-variables-ambiente.md)
antes de habilitar el envío en un ambiente compartido.

## API de Bitácora

La ruta base de Bitácora se forma con `MICROSERVICE_PREFIX` y
`MICROSERVICE_VERSION`. Con la configuración local actual es:

```text
/portal-divisas/configuraciones/bitacora/v1
```

Todos los endpoints requieren los headers corporativos existentes y el header
canónico `x-id-consumidor`. La secuencia de seguridad es:

1. el servicio valida primero la credencial del proxy; una credencial ausente o
   inválida responde `401` sin leer ni utilizar `x-id-consumidor`;
2. valida `x-id-acceso` con `UseEncryptionV2` y el servicio corporativo de
   llaves; si falta, es inválido o la dependencia no está disponible responde
   `401` sin bypass;
3. después compara de forma exacta `x-id-consumidor` contra
   `LOGBOOK_ALLOWED_CONSUMERS`;
4. un header ausente o un consumidor no incluido responde `403`, sin ejecutar
   consultas ni escrituras de Bitácora.

La premisa aprobada es que el proxy elimina cualquier `x-id-consumidor` enviado por
el cliente, autentica al consumidor y reinserta el header confiable. Este
repositorio consume ese contrato; no configura ni verifica el comportamiento
del proxy.

| Método | Ruta                                                | Descripción                                                |
| ------ | --------------------------------------------------- | ---------------------------------------------------------- |
| POST   | `/interno/eventos-de-auditoria`                     | Registra un evento de auditoría servicio-a-servicio.       |
| POST   | `/api/bitacora`                                     | Consulta eventos por módulo, fechas y usuario.             |
| GET    | `/api/bitacora/:idBitacora`                         | Consulta un evento por identificador.                      |
| POST   | `/interno/eventos-de-auditoria/preparar`            | Reserva una auditoría antes del cambio de negocio (TO-BE). |
| POST   | `/interno/eventos-de-auditoria/confirmar`           | Confirma un cambio aplicado (TO-BE).                       |
| POST   | `/interno/eventos-de-auditoria/cancelar`            | Cancela una reserva sin cambio efectivo (TO-BE).           |
| POST   | `/interno/eventos-de-auditoria/reconciliacion`      | Resuelve un resultado incierto o inconsistente (TO-BE).    |
| GET    | `/interno/eventos-de-auditoria/{claveIdempotencia}` | Consulta el estado coordinado (TO-BE).                     |

### Registrar un evento

`POST /interno/eventos-de-auditoria`

```json
{
  "id": "audit-event-0001",
  "moduleId": "TEF/DIVISAS",
  "action": "REGISTRAR",
  "description": "Registro de evento de auditoría",
  "previousState": {},
  "currentState": {},
  "idCorrelacion": "correlation-0001"
}
```

`action` acepta `CONSULTAR`, `REGISTRAR`, `EDITAR` o `ELIMINAR`. Los campos
`previousState` y `currentState` son opcionales. La respuesta exitosa contiene
el identificador del evento registrado.

### Coordinación transaccional TO-BE

Las cinco rutas de coordinación están documentadas, pero permanecen
deshabilitadas hasta cerrar los gates de seguridad, persistencia, concurrencia,
datos, rollback y cutover. Todas requieren `token`, `x-id-acceso`,
`x-id-consumidor` y aceptan opcionalmente `x-id-correlacion`; si falta, el
servicio lo genera. En el documento OpenAPI, esa visibilidad explícita aplica
únicamente a las seis operaciones bajo `/interno/eventos-de-auditoria`; las dos
rutas legacy `/api/bitacora` no reciben el parámetro por herencia accidental.

La coordinación se persiste en
`MonitoreoClientes.operacionesAuditoria`; el evento histórico final continúa en
`MonitoreoClientes.bitacoraPortalDivisas`. El registro simple no se convierte
en coordinación y conserva su comportamiento histórico, incluido `409` para
una clave repetida.

### Consultar eventos

`POST /api/bitacora`

```json
{
  "idModulo": "TEF/DIVISAS",
  "fechaInicio": "2024-01-01",
  "fechaFin": "2024-01-31",
  "idUsuario": "consumer-id"
}
```

`idModulo` es obligatorio; `fechaInicio`, `fechaFin` e `idUsuario` son
opcionales.

### Consultar un evento por identificador

`GET /api/bitacora/:idBitacora`

Las respuestas conservan el envelope de
`Portal-Divisas-Configuraciones-Bitacora`. Las respuestas `2xx` contienen
`mensaje`, `folio` y `resultado` cuando corresponde, y omiten `codigo`.
Los errores incluyen `codigo`, `mensaje`, `folio`, `info` y `detalle`; sus
códigos siguen el patrón
`<status>.Portal-Divisas-Configuraciones-Bitacora.<status><status>`.

### Despliegue y rollback de `x-id-consumidor`

El despliegue debe realizarse por versión y routing:

1. inventariar consumidores y configurar únicamente identificadores canónicos
   aprobados en `LOGBOOK_ALLOWED_CONSUMERS`;
2. desplegar la versión nueva sin modificar datos ni configuración del proxy;
3. dirigir tráfico de forma gradual y validar operaciones permitidas, rechazos
   `401/403`, latencia y errores mediante `x-id-correlacion`, sin registrar
   identidades;
4. completar el routing cuando los consumidores previstos usen el contrato.

Se trata como premisa aprobada —no como gate adicional de este repositorio— que
el proxy elimina cualquier `x-id-consumidor` entrante y lo reinserta después de
autenticar. Un aumento inesperado de `401/403`, errores, latencia o pérdida de
paridad es criterio para regresar el routing o la versión del servicio.

El rollback no revierte datos: los eventos ya persistidos se conservan, no se
ejecuta backfill, dual-write ni fallback y no se borra ni modifica
`MonitoreoClientes.bitacoraPortalDivisas`. La versión anterior puede ignorar el
header adicional.

## Arquitectura

El módulo de Bitácora sigue arquitectura hexagonal y DDD estricto:

```text
presentation -> application -> domain <- infrastructure
```

- `presentation`: controladores, DTOs, headers y serialización.
- `application`: casos de uso.
- `domain`: modelos, reglas e interfaces.
- `infrastructure`: repositorios, proxy y adaptadores de persistencia.

El dominio no depende de NestJS, HTTP, MongoDB ni otros detalles de
infraestructura.

## Pruebas y validaciones

```bash
pnpm lint
pnpm architecture
pnpm test
pnpm build
```

Las pruebas unitarias y HTTP que no deben llamar servicios corporativos usan
overrides explícitos o espías locales con valores sintéticos. La suite
`tests/corporate-security.test.ts` cubre el `ProxyAuthGuard` real con pares RSA
efímeros y `KeysService` con respuestas controladas de éxito, rechazo, timeout
y red. Ninguna suite requiere credenciales reales.

`@gs/crypto@0.1.1` puede emitir mensajes sensibles desde `KeysService`; la
aplicación los redirige por `RedactingLogger`. Si una actualización de la
dependencia modifica esos mensajes y la redacción no puede comprobarse,
el gate de seguridad impide habilitar el flujo hasta corregir la dependencia
o la frontera de logging. No se modifican archivos de `node_modules`.

### Herramientas de contrato y paridad

`dist-tools/` contiene JavaScript generado para ejecutar herramientas que no
forman parte del arranque del microservicio:

| Archivo                                      | Propósito                                                                                                                           |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `dist-tools/tests/parity/compare-logbook.js` | Compara `POST /api/bitacora` entre Java y NestJS, clasificando status, envelope/resultado, orden, correlación y umbral de latencia. |
| `dist-tools/src/common/normalizer.js`        | Versión compilada del normalizador usado por la prueba de paridad.                                                                  |

Se generan con el siguiente comando:

```bash
pnpm build:tools
```

`dist-tools/` es una salida generada. No edites sus archivos manualmente ni los
uses como fuente; realiza los cambios en `src/` o `tests/` y vuelve a ejecutar
`pnpm build:tools` cuando necesites regenerarlos.

### Pruebas opcionales con dependencias externas

| Comando                       | Requisito                                                                                              |
| ----------------------------- | ------------------------------------------------------------------------------------------------------ |
| `pnpm test:e2e`               | Requiere `GATEWAY_BASE_URL`.                                                                           |
| `pnpm test:parity`            | Requiere `JAVA_BASE_URL` y `NEST_BASE_URL`.                                                            |
| `pnpm test:parity:logbook`    | Requiere `JAVA_BASE_URL` y `NEST_BASE_URL`; acepta `PARITY_LOGBOOK_*` y `PARITY_MAX_LATENCY_DELTA_MS`. |
| `pnpm test:integration:mongo` | Usa una base/colección temporal sintética; permite `LOGBOOK_MONGO_TEST_URI` y `LOGBOOK_MONGO_TEST_DB`. |

En la verificación local de este cambio, `pnpm test:contract` pasó las 14
operaciones y `pnpm test:e2e` quedó omitido por no existir `GATEWAY_BASE_URL`;
`pnpm test:parity` conservó el gate y no se ejecutó por faltar
`JAVA_BASE_URL` y `NEST_BASE_URL`. Antes del despliegue deben proporcionarse
esas dependencias externas.

Para ejecutar un smoke test del endpoint de health:

```bash
pnpm smoke
```

`pnpm smoke` usa `PORT` y `/health` por defecto. Para Logbook configurado con
prefijo y versión, define `SMOKE_PATH` con la ruta efectiva, por ejemplo
`/portal-divisas/configuraciones/bitacora/v1/health`.

## Documentación adicional

- [Inventario contractual](docs/contract/logbook-inventory.md)
- [Reporte de integración corporativa](docs/migration/corporate-integration.md)
- [Matriz negativa](docs/contract/negative-matrix.md)
- [Handoff operativo](docs/operations/handoff.md)
- [Validación de DocumentDB](docs/operations/documentdb-validation.md)
- [Configuración y validación de variables de ambiente](docs/validacion-variables-ambiente.md)
- [Integración del logger corporativo](docs/winston-logger-integration.md)

## Configuración complementaria y contrato

### Modos de persistencia

| Condición                    | Repositorio utilizado | Configuración requerida                                                           |
| ---------------------------- | --------------------- | --------------------------------------------------------------------------------- |
| `NODE_ENV=test`              | Memoria               | Solo `MICROSERVICE_PORT`                                                          |
| `USE_IN_MEMORY=true`         | Memoria               | Solo `MICROSERVICE_PORT`                                                          |
| `DATABASE_ENGINE=mongodb`    | MongoDB               | `MONGO_URI`, `LOGBOOK_DB`, `LOGBOOK_COLLECTION` y `LOGBOOK_ALLOWED_CONSUMERS`     |
| `DATABASE_ENGINE=documentdb` | DocumentDB            | `DOCUMENT_DB_*`, `LOGBOOK_DB`, `LOGBOOK_COLLECTION` y `LOGBOOK_ALLOWED_CONSUMERS` |

Pasos locales:

```bash
nvm use
cp .env.example .env
./downloadeps.sh
```

**No uses `pnpm install` directamente para instalar las dependencias de este proyecto.** El script `./downloadeps.sh` es el flujo obligatorio porque configura temporalmente el acceso al repositorio privado de CodeArtifact.

Ese script requiere Node.js `v26.12.1`, AWS CLI, un perfil con acceso a
CodeArtifact y pnpm `12.5.1`; valida las versiones antes de instalar, administra
temporalmente `.npmrc` y limpia las credenciales al terminar. `pnpm-workspace.yaml`
usa `nodeVersion: 26.12.1` y `engineStrict: true` para rechazar instalaciones
con otra versión de Node.js.

`MICROSERVICE_PREFIX` y `MICROSERVICE_VERSION` forman el prefijo global de las URLs. Health y Swagger también lo utilizan.

### Comandos de validación

| Comando                                   | Uso                        | Nota importante                                                              |
| ----------------------------------------- | -------------------------- | ---------------------------------------------------------------------------- |
| `pnpm lint`                               | Validación TypeScript      | Ejecuta `tsc --noEmit`; no es un linter de estilo                            |
| `pnpm type-check`                         | Validación TypeScript      | Ejecuta la misma comprobación del compilador                                 |
| `pnpm architecture`                       | Regla de arquitectura      | Revisa que el dominio de `logbook` no dependa de infraestructura             |
| `pnpm test`                               | Suite Vitest completa      | Detecta `tests/**/*.test.ts`                                                 |
| `pnpm exec vitest run tests/http.test.ts` | Una prueba específica      | Sustituye la ruta según sea necesario                                        |
| `pnpm build`                              | Compilación de `src`       | Elimina y vuelve a crear `dist`                                              |
| `pnpm start`                              | Ejecutar compilación       | Requiere haber ejecutado `pnpm build`                                        |
| `pnpm start:dev`                          | Nest en modo watch         | Usa la configuración local                                                   |
| `pnpm test:e2e`                           | Pruebas detrás del gateway | Comprueba routing, headers y formato básico; se omite sin `GATEWAY_BASE_URL` |
| `pnpm test:parity:logbook`                | Comparación Java/Nest      | Compara una ruta de Bitácora; requiere las URLs configuradas por el script   |
| `pnpm smoke`                              | Smoke de health            | Usa `PORT` (default `3000`) y `SMOKE_PATH` (default `/health`)               |

Verificación local recomendada:

```bash
pnpm lint && pnpm architecture && pnpm test
```

### Pruebas con dependencias externas

Estas pruebas son opcionales para el desarrollo local y requieren recursos que no arrancan dentro de este repositorio:

| Prueba           | Para qué sirve                                                                                                    | Requisito                                                                           |
| ---------------- | ----------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Contrato Bruno   | Referencia manual al contrato externo de las 14 operaciones legacy de Catálogos; no es una prueba de este paquete | Colección Java/Bruno externa, por ejemplo `../coleccion-bruno-apd/LEGACY/CATALOGOS` |
| E2E gateway      | Verificación externa de routing; no prueba un módulo local de Catálogos ni sustituye pruebas de seguridad         | `GATEWAY_BASE_URL`                                                                  |
| Parity Java/Nest | Compara una misma ruta y respuesta contra el API Java legacy y NestJS                                             | `JAVA_BASE_URL`, `NEST_BASE_URL`; `PARITY_ROUTE` es opcional                        |

No asumas una ruta absoluta para la colección Bruno: cada desarrollador puede
organizar sus repositorios de forma distinta. La colección de Catálogos es una
referencia externa, no una suite implementada ni ejecutada por este microservicio.

> `pnpm smoke` no lee `MICROSERVICE_PORT`, `MICROSERVICE_PREFIX` ni `MICROSERVICE_VERSION`. Usa `SMOKE_PATH` cuando el servidor tenga prefijo o versión.

### Contrato HTTP y seguridad

#### Referencia externa: contrato legacy de Catálogos

Catálogos no es parte de este microservicio y no tiene módulo, endpoints ni
persistencia local aquí. La siguiente información sirve únicamente para
consultar el contrato del servicio Java legacy y sus fixtures Bruno; no describe
funcionalidad implementada en este repositorio.

| Regla         | Debe conservarse                                 |
| ------------- | ------------------------------------------------ |
| Operaciones   | Las 14 operaciones legacy de catálogo            |
| Casing        | Mayúsculas/minúsculas de las rutas legacy        |
| Respuestas    | `codigo`, `mensaje`, `folio`, `info`, `detalles` |
| Identificador | Códigos `Portal-Divisas`                         |
| Exclusiones   | No registrar rutas TEF                           |

Rutas de escritura relevantes:

| Contexto          | Operación         | Método y ruta                           | Efecto                       |
| ----------------- | ----------------- | --------------------------------------- | ---------------------------- |
| `catalogs` legacy | Registrar divisa  | `POST /api/catalogos/divisas/registrar` | Crea la divisa y sus límites |
| `catalogs` legacy | Actualizar divisa | `PUT /api/catalogos/divisas`            | Solo cambia `activo`         |

Las divisas nuevas y sus límites generados comienzan inactivos, igual que en Java legacy.

#### Contrato HTTP de `logbook`

Las consultas centrales conservan el casing legacy y el envelope de
`Portal-Divisas`:

| Método | Ruta                            | Propósito                                    |
| ------ | ------------------------------- | -------------------------------------------- |
| `POST` | `/api/bitacora`                 | Consulta eventos por módulo y filtros        |
| `GET`  | `/api/bitacora/:idBitacora`     | Consulta un evento por identificador         |
| `POST` | `/interno/eventos-de-auditoria` | Registra un evento servicio-a-servicio nuevo |

El endpoint interno no existe en Java legacy. Requiere consumidor autenticado y
autorizado por allowlist, usa `id` como clave de idempotencia y responde `201`
con el identificador; un duplicado responde `409`. No debe habilitar bypass
cuando una auditoría requerida falla. La colección central es
`MonitoreoClientes.bitacoraPortalDivisas`; no se deben leer colecciones de
otros bounded contexts sin owner, contrato y ACL aprobados.

#### Headers y responsabilidades

| Header / componente          | Responsabilidad                                       |
| ---------------------------- | ----------------------------------------------------- |
| `token` — configurable       | Token del proxy                                       |
| `x-id-acceso` — configurable | Identificador de acceso                               |
| `ProxyAuthGuard`             | Protege las operaciones de `LogbookController`        |
| `AuditConsumerGuard`         | Autoriza el consumidor en las operaciones de Bitácora |
| Cifrado corporativo          | Es independiente de autenticación/autorización        |
| `x-id-correlacion`           | Correlación y trazabilidad                            |

No registres valores de tokens ni headers. Redacta credenciales y PII en logs,
métricas, trazas y fixtures. Conserva únicamente `idCorrelacion`, operación,
estado y latencia; no hay gateway local ni métricas operativas en memoria.

#### Contrato nuevo de coordinación de auditoría

La API de coordinación de auditoría (`preparar`, `confirmar`, `cancelar` y
`reconciliación`) no existe en el servicio Java legacy ni en sus fixtures
Bruno. Por lo tanto, su ausencia en Java/Bruno no es un bloqueo para actualizar
el contrato nuevo documentado en
`docs/portal-divisas-configuraciones-bitacora-v1_0.yaml`. Para esta API, usar como
referencia el OpenSpec aprobado, la implementación Nest y sus pruebas; conservar
el contrato legacy de las demás operaciones `Portal-Divisas` sin extenderle
requisitos de paridad que no aplican.
