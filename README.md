# Microservice DVS Catalogs

Microservicio NestJS para los catálogos de Divisas, compatible con el contrato
legacy de `Portal-Divisas`.

## Requisitos

| Requisito | Detalle |
| --- | --- |
| Node.js | Versión exacta `v26.12.1`. |
| pnpm | Versión `12.5.1`. |
| NestJS | Versión mayor `v11.x`. |
| Base de datos | MongoDB o AWS DocumentDB cuando no se use memoria. |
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

| Variable | Valor de ejemplo | Descripción |
| --- | --- | --- |
| `MICROSERVICE_PORT` | `5050` | Puerto local donde escucha el servicio. |
| `MICROSERVICE_PREFIX` | `/portal-divisas/configuraciones/catalogos` | Prefijo global de las URLs. |
| `MICROSERVICE_URL` | `http://localhost:5050` | URL base del servicio. |
| `MICROSERVICE_VERSION` | `1` | Versión que forma parte del prefijo global. |

Ejemplo:

```dotenv
# RUTA DEL MICROSERVICIO
MICROSERVICE_PORT=5050
MICROSERVICE_PREFIX=/portal-divisas/configuraciones/catalogos
MICROSERVICE_URL=http://localhost:5050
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
MONGO_URI=mongodb://localhost:27017
CATALOGS_DB=catalogs
```

### DocumentDB

Selecciona el motor `documentdb` y configura las siguientes variables:

| Variable | Descripción |
| --- | --- |
| `DATABASE_ENGINE` | Debe tener el valor `documentdb`. |
| `DOCUMENT_DB_URI` | URI de conexión al clúster DocumentDB. |
| `DOCUMENT_DB_DATABASE` | Nombre de la base de datos de catálogos. |
| `DOCUMENT_DB_CREDENTIALS_SECRET` | Referencia al secreto de credenciales que resolverá el rol AWS asignado. |
| `DOCUMENT_DB_CERTIFICATED_NAME` | Nombre del certificado utilizado por la conexión. |
| `DOCUMENT_DB_CONNECTION_ATTEMPTS` | Número de intentos de conexión. |
| `DOCUMENT_DB_CONNECTION_TIMEOUT` | Tiempo de espera de la conexión. |

Ejemplo mínimo:

```dotenv
DATABASE_ENGINE=documentdb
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

Para ejecutar la compilación:

```bash
pnpm build
pnpm start
```

Las URLs se construyen a partir de `MICROSERVICE_URL`,
`MICROSERVICE_PREFIX` y `MICROSERVICE_VERSION`. Sin prefijo adicional, la
aplicación expone las siguientes rutas versionadas:

- Health: `GET /v1/health`
- Status: `GET /v1/status`
- Swagger UI: `GET /v1/swagger`
- Documento OpenAPI: `GET /v1/swagger-json`

Con `MICROSERVICE_PREFIX=/portal-divisas/configuraciones/catalogos` y
`MICROSERVICE_VERSION=1`, por ejemplo, Swagger queda disponible en
`/portal-divisas/configuraciones/catalogos/v1/swagger`. Health y Status son
comprobaciones básicas; no validan la conectividad con MongoDB, DocumentDB ni
servicios externos.

## Logging, correlación y monitoreo

Las solicitudes HTTP se registran con el formato corporativo de `@gs/logger`
y `express-winston`. El middleware conserva o genera un identificador y lo
propaga en `x-correlation-id` y `x-request-id`, además de incluirlo en el
envelope de respuesta mediante `folio` cuando corresponde.

Los headers, cuerpos y respuestas pasan por un filtro de redacción. No se
registran valores de `token`, `x-id-acceso`, credenciales, llaves, PII ni otros
campos sensibles.

El monitoreo corporativo se controla con `AWS_LOG_ENABLED`:

- `AWS_LOG_ENABLED=false` deshabilita `MonitoringModule` y permite trabajar
  localmente sin configuración de envío a AWS.
- Si se omite o tiene cualquier otro valor, el monitoreo queda habilitado y
  requiere `AWS_LOG_REGION`, `AWS_LOG_BUCKET`, `AWS_LOG_PREFIX`,
  `AWS_LOG_MAX_SIZE` y un `TEMP_FILES_PATH` utilizable.
- `AWS_LOG_UPLOAD_INTERVAL` es opcional y usa `10000` milisegundos por defecto.
- `LOG_LEVEL` es opcional y usa `info` por defecto.

Consulta la [guía de integración del logger](docs/winston-logger-integration.md)
y la [validación de variables de ambiente](docs/validacion-variables-ambiente.md)
antes de habilitar el envío en un ambiente compartido.

## API de catálogos

Todas las rutas de catálogo requieren los headers configurados para el proxy.
Por defecto son:

```http
token: <valor proporcionado por el proxy>
x-id-acceso: <valor proporcionado por el proxy>
```

No se registran ni se incluyen tokens, credenciales o datos personales en
fixtures y logs.

| Método | Ruta |
| --- | --- |
| GET | `/api/catalogos/paises` |
| GET | `/api/catalogos/estados` |
| GET | `/api/catalogos/divisas` |
| PUT | `/api/catalogos/divisas` |
| POST | `/api/catalogos/divisas/registrar` |
| GET | `/api/catalogos/identificaciones` |
| GET | `/api/catalogos/estatus-cotizacion` |
| GET | `/api/catalogos/TipoOperacion` |
| GET | `/api/catalogos/TipoCliente` |
| GET | `/api/catalogos/campanias/PerfilCliente` |
| GET | `/api/catalogos/campanias/TipoLimite` |
| GET | `/api/catalogos/campanias/TipoAcumulado` |
| GET | `/api/catalogos/campanias/Estatus` |
| GET | `/api/catalogos/campanias/RangoEdades` |

Las respuestas conservan el envelope de `Portal-Divisas`:
`codigo`, `mensaje`, `folio`, `info` y `detalles`. Una consulta sin resultados
responde con `404` y código `SIN_RESULTADOS`; las divisas nuevas y sus límites
comienzan inactivos.

La especificación contractual completa está en
[`docs/contract/catalogos-inventory.md`](docs/contract/catalogos-inventory.md).

## Arquitectura

El módulo de catálogos sigue arquitectura hexagonal y DDD estricto:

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

### Herramientas de contrato y paridad

`dist-tools/` contiene JavaScript generado para ejecutar herramientas que no
forman parte del arranque del microservicio:

- `dist-tools/tests/contract/catalog-contract.js` valida las 14 operaciones de
  catálogos de la colección Bruno y confirma que no se publiquen rutas TEF.
- `dist-tools/tests/parity/compare-readings.js` compara una ruta entre Java y
  NestJS usando `src/common/normalizer.ts` para ignorar campos no deterministas.
- `dist-tools/src/common/normalizer.js` es la versión compilada del normalizador
  usado por la prueba de paridad.

Se generan con:

```bash
pnpm build:tools
```

`dist-tools/` es una salida generada. No edites sus archivos manualmente ni los
uses como fuente; realiza los cambios en `src/` o `tests/` y vuelve a ejecutar
`pnpm build:tools` cuando necesites regenerarlos.

Pruebas opcionales con dependencias externas:

```bash
pnpm test:e2e       # requiere GATEWAY_BASE_URL
pnpm test:contract  # requiere la colección Bruno de CATALOGOS
pnpm test:parity    # requiere JAVA_BASE_URL y NEST_BASE_URL
```

Para un smoke test del endpoint de health:

```bash
pnpm smoke
```

`pnpm smoke` usa `PORT` y `/health`; no interpreta el prefijo ni la versión del
microservicio.

## Documentación adicional

- [Inventario contractual](docs/contract/catalogos-inventory.md)
- [Matriz negativa](docs/contract/negative-matrix.md)
- [Handoff operativo](docs/operations/handoff.md)
- [Validación de DocumentDB](docs/operations/documentdb-validation.md)
- [Configuración y validación de variables de ambiente](docs/validacion-variables-ambiente.md)
- [Integración del logger corporativo](docs/winston-logger-integration.md)
