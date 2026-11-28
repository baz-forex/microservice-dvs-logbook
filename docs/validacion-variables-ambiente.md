# Validación de variables de ambiente

## Propósito

Este documento describe cómo este microservicio define, carga, valida, transforma y consume sus variables de ambiente. Está pensado como referencia para implementar el mismo mecanismo en otro microservicio NestJS + TypeScript.

La implementación utiliza:

- `.env.example` como plantilla de nombres esperados.
- `dotenv` para cargar los valores desde `.env`.
- `envalid` para validar y convertir los valores.
- `@nestjs/config` para integrar la validación con el contenedor de configuración de NestJS.

Archivos principales:

- `.env.example`
- `src/validate-env.ts`
- `src/config/config.ts`
- `src/app.module.ts`
- `src/main.ts`

## 1. `.env.example` es una plantilla, no un validador

`.env.example` contiene nombres de variables, pero no valores ni reglas de tipo. Por ejemplo:

```dotenv
MICROSERVICE_URL
MICROSERVICE_PORT
DOCUMENT_DB_DATABASE
```

Este archivo sirve para comunicar qué nombres debe configurar cada ambiente. No es leído automáticamente por `envalid` y no determina si una variable es obligatoria, numérica o una URL.

Para ejecutar el servicio se debe crear `.env` a partir de esta plantilla y asignar valores reales:

```bash
cp .env.example .env
```

Las credenciales, llaves privadas y secretos no deben agregarse al repositorio.

## 2. Registro de las variables en `validate-env.ts`

La función exportada es:

```ts
export const validateEnv = (config: Record<string, unknown>) => {
  const clean = cleanEnv(config, {
    // reglas...
  });

  const validatedConfig = { ...config, ...clean };
  // Solo se escriben valores validados cuando config es process.env.

  return validatedConfig;
};
```

El segundo argumento de `cleanEnv` es el contrato real de configuración. Cada propiedad tiene el nombre exacto de una variable y un validador de `envalid`.

### Validadores utilizados

| Validador | Comportamiento | Variables en este servicio |
| --- | --- | --- |
| `str()` | Exige que el valor sea una cadena; sin `default`, la variable es obligatoria. | Llaves, secretos, nombres, prefijos y rutas |
| `num()` | Convierte el valor a número y rechaza valores no numéricos. | `DOCUMENT_DB_CONNECTION_ATTEMPTS`, `DOCUMENT_DB_CONNECTION_TIMEOUT` |
| `port()` | Convierte y valida un puerto válido. | `MICROSERVICE_PORT` |
| `url()` | Valida que el valor sea una URL válida. | `MICROSERVICE_URL` |
| `choices` | Limita el valor a una lista permitida. | `NODE_ENV` |

Una variable es obligatoria cuando se usa un validador sin `default`. Por ejemplo:

```ts
PROXY_SECRET_KEY: str(),
```

Si falta `PROXY_SECRET_KEY`, `cleanEnv` reporta un error; el reporter por defecto de `envalid` imprime el detalle y termina el proceso Node con código 1.

Una variable es opcional cuando tiene `default`. Por ejemplo:

```ts
MICROSERVICE_PORT: port({ default: 4051 }),
MICROSERVICE_URL: url({ default: 'http://localhost:4051' }),
```

Si no están definidas, se usan esos valores. Si sí están definidas, se validan y se convierten.

## 3. Reglas vigentes por variable

### Entorno y servidor

| Variable | Regla | Default |
| --- | --- | --- |
| `NODE_ENV` | `str` y uno de `development`, `test`, `production`, `staging` | `development` |
| `MICROSERVICE_URL` | `url` | `http://localhost:4051` |
| `MICROSERVICE_PORT` | `port` | Obligatoria |
| `MICROSERVICE_PREFIX` | `str` | `/` |
| `MICROSERVICE_VERSION` | `str` | `1` |

### DocumentDB/MongoDB

| Variable | Regla | Default |
| --- | --- | --- |
| `DOCUMENT_DB_DATABASE` | `str` | Obligatoria |
| `DOCUMENT_DB_CERTIFICATED_NAME` | `str` | Obligatoria |
| `DOCUMENT_DB_CREDENTIALS_SECRET` | `str` | Obligatoria |
| `DOCUMENT_DB_CONNECTION_ATTEMPTS` | `num` | Obligatoria con DocumentDB |
| `DOCUMENT_DB_CONNECTION_TIMEOUT` | `num` | Obligatoria con DocumentDB |
| `DOCUMENT_DB_URI` | `str` | Obligatoria con DocumentDB |

Estas variables se exigen solo cuando DocumentDB es el motor activo. En
MongoDB, `MONGO_URI` y `CATALOGS_DB` son los requisitos equivalentes.

### Proxy, seguridad y criptografía

Fuera de memoria/pruebas, las siguientes variables usan `str()` sin default y
son obligatorias para los módulos corporativos activos:

```text
PROXY_HEADER_NAME
PROXY_SECRET_KEY
SECURITY_HEADER_NAME
SECURITY_SERVICE_URL
SECURITY_PREFIX
SECURITY_SERVICE_VERSION
SECURITY_SERVICE_KEYS_PATH
SECURITY_ENCRYPTION_TTL
SECURITY_ENCRYPTION_SYMMETRIC_KEY
SECURITY_ENCRYPTION_HMACKEY
```

### Monitoreo

El monitoreo se deshabilita únicamente cuando `AWS_LOG_ENABLED` contiene
exactamente la cadena `false`. Si la variable está ausente o tiene cualquier
otro valor, el camino de monitoreo está habilitado y son obligatorias:

```text
AWS_LOG_REGION
AWS_LOG_BUCKET
AWS_LOG_PREFIX
AWS_LOG_MAX_SIZE (num)
TEMP_FILES_PATH
```

`AWS_LOG_UPLOAD_INTERVAL` es opcional y usa `10000` milisegundos. `AWS_LOG_REGION`
usa `us-east-1` dentro del paquete corporativo cuando se consume fuera de este
contrato; este servicio lo exige explícitamente en el camino habilitado.
`AWS_LOG_MAX_SIZE` debe ser un número mayor que cero. `TEMP_FILES_PATH` debe
existir o poder crearse como directorio y tener permisos de escritura; una ruta
no utilizable detiene el arranque con el nombre de la variable, sin incluir su
valor.

## 4. Paso a paso del arranque

### Paso 1: se prepara el ambiente

El proceso recibe variables del sistema y, localmente, se recomienda cargarlas desde `.env`. `.env.example` solamente sirve como referencia para crear ese archivo.

### Paso 2: `dotenv` carga `.env`

En `src/config/config.ts` se ejecuta:

```ts
import dotenv from 'dotenv';
dotenv.config();
```

Esto agrega las variables de `.env` a `process.env`. Las variables que ya existan en el entorno del proceso conservan prioridad según el comportamiento de `dotenv`.

### Paso 3: se hace una validación temprana

`src/app.module.ts` valida inmediatamente después de que `src/config/config.ts`
carga dotenv:

```ts
validateEnv(process.env);
```

Esta validación ocurre antes de evaluar la composición dinámica de los módulos.
Su objetivo práctico es detener pronto el proceso si faltan variables o tienen
un formato inválido, antes de `listen`.

### Paso 4: Nest registra el módulo de configuración

En `src/app.module.ts` se registra:

```ts
ConfigModule.forRoot({
  load: [configuration],
  isGlobal: true,
  cache: true,
  validate: validateEnv
});
```

Cada opción cumple una función:

- `load: [configuration]` construye la configuración agrupada (`server`,
  `database`, `headers`, `collections` y `app`).
- `isGlobal: true` permite inyectar `ConfigService` sin importar `ConfigModule` en cada módulo.
- `cache: true` conserva los valores para las lecturas posteriores.
- `validate: validateEnv` registra la función como validador oficial de Nest.

Como `app.module.ts` llama directamente a `validateEnv` y Nest también la
registra como callback de `ConfigModule.forRoot`, la función puede ejecutarse
dos veces durante el arranque. La función es idempotente para este uso, porque
vuelve a leer y normalizar los mismos valores sin acumular efectos en
`process.env`.

### Paso 5: `envalid` valida y normaliza

`cleanEnv(config, specs)` recorre las reglas registradas:

1. Busca cada variable por su nombre.
2. Si no existe y tiene `default`, usa el default.
3. Si no existe y no tiene `default`, registra un error de variable faltante.
4. Ejecuta el validador (`str`, `num`, `port` o `url`).
5. Convierte los valores cuando corresponde, por ejemplo texto numérico a `number`.
6. Rechaza valores inválidos o valores de `NODE_ENV` fuera de `choices`.
7. Si hay errores, el reporter propio solo identifica nombres de variables y
   lanza `EnvironmentValidationError`; nunca imprime valores ni el mapa completo
   de ambiente.

### Paso 6: se combinan variables conocidas y no conocidas

El resultado se arma así:

```ts
const validatedConfig = { ...config, ...clean };
```

Esto conserva variables de ambiente que no tienen una regla en el objeto de `cleanEnv`, y reemplaza las variables registradas por sus valores normalizados o por sus defaults.

Por ejemplo, una variable no registrada no es rechazada por esta implementación. En cambio, una variable registrada sí debe cumplir su regla.

### Paso 7: se actualiza `process.env`

Cuando la entrada es el objeto global `process.env`, la función escribe
únicamente los valores validados de vuelta en ese objeto. No reemplaza el mapa
completo ni copia un mapa de prueba al proceso. Así, los paquetes corporativos
que leen `process.env` y `ConfigService` reciben los defaults y conversiones sin
exponer variables sensibles.

### Paso 8: la aplicación consume configuración agrupada

La función `configuration()` transforma las variables planas en una estructura de configuración:

```ts
server: {
  url: process.env.MICROSERVICE_URL,
  prefix: process.env.MICROSERVICE_PREFIX,
  port: process.env.MICROSERVICE_PORT,
  version: process.env.MICROSERVICE_VERSION
}
```

Después, los consumidores pueden obtener la sección `server` con
`ConfigService`. `src/main.ts` conserva `AppConfig` como frontera para iniciar
Nest, configurar el prefijo global, el versionado y Swagger.

## 5. Inventario de este microservicio

`.env.example` contiene el inventario operativo, pero la regla de obligatoriedad
depende del camino de ejecución:

- Servidor: `MICROSERVICE_PORT` es obligatorio; `NODE_ENV`,
  `MICROSERVICE_URL`, `MICROSERVICE_PREFIX` y `MICROSERVICE_VERSION` tienen
  defaults o choices documentados.
- Persistencia: MongoDB consume `MONGO_URI` y `CATALOGS_DB`; DocumentDB
  consume sus seis variables `DOCUMENT_DB_*`. `NODE_ENV=test` o
  `USE_IN_MEMORY=true` omite ambas conexiones.
- Catálogos: los doce nombres `CATALOG_*_COLLECTION` son obligatorios y se
  validan con `str()` sin default. Sus nombres no son secretos; las credenciales
  y llaves nunca deben incluirse en el repositorio.
- Proxy y seguridad: `PROXY_SECRET_KEY` y las variables de cifrado/servicio
  corporativo se exigen fuera de memoria/pruebas. `PROXY_TOKEN_HEADER` y
  `PROXY_ACCESS_HEADER` son aliases legacy; cuando falta el nombre canónico se
  conserva el alias como nombre efectivo para Portal-Divisas.
- Monitoreo: `AWS_LOG_ENABLED=false` debe declararse de forma explícita para
  desactivarlo. Si está ausente o no es exactamente `false`, se exigen
  `AWS_LOG_REGION`, `AWS_LOG_BUCKET`, `AWS_LOG_PREFIX`, `AWS_LOG_MAX_SIZE` y
  `TEMP_FILES_PATH`; `AWS_LOG_UPLOAD_INTERVAL` usa `10000`.

Las variables que aparecen en `.env.example` pero no tienen una regla de
obligatoriedad productiva son placeholders o extensiones opcionales de los
paquetes corporativos (por ejemplo, `DOCUMENT_DB_CERTIFICATE_PARTS`,
`ASYMMETRIC_CRYPTO_*`, `SECURITY_HASHING_PRIVATE_KEY`,
`HMAC_ENCRYPTION_*` y credenciales opcionales del proxy). Se conservan para
documentar integraciones conocidas, pero no se convierten en requisitos sin un
consumidor runtime explícito. Las variables desconocidas del proceso también
se conservan sin considerarse contrato. Las credenciales del proveedor nunca se
documentan, ni siquiera como ejemplos comentados.

`AWS_LOG_ENABLED` sí forma parte del contrato actual y se valida antes de
seleccionar `MonitoringModule`:

```ts
process.env.AWS_LOG_ENABLED !== 'false' ? [MonitoringModule] : []
```

Por lo tanto, `false` debe ser explícito en los ambientes que no tengan destino
corporativo. Un valor ausente no desactiva el monitoreo.

## 6. Cómo replicarlo en otro microservicio

### Paso 1: definir el contrato de nombres

Crear `.env.example` con una variable por línea, sin secretos reales. Incluir únicamente variables que el servicio realmente use y distinguir las opcionales de las obligatorias en la documentación.

### Paso 2: instalar dependencias

```bash
pnpm add envalid @nestjs/config dotenv
```

### Paso 3: crear el validador

Crear `src/validate-env.ts` y registrar una regla por variable:

```ts
import { cleanEnv, num, port, str, url } from 'envalid';

export const validateEnv = (config: Record<string, unknown>) => {
  const clean = cleanEnv(config, {
    NODE_ENV: str({
      choices: ['development', 'test', 'production', 'staging'],
      default: 'development'
    }),
    SERVICE_PORT: port({ default: 4051 }),
    SERVICE_URL: url({ default: 'http://localhost:4051' }),
    REQUIRED_SECRET: str(),
    RETRY_COUNT: num({ default: 3 })
  });

  const validatedConfig = { ...config, ...clean };
  process.env = { ...process.env, ...validatedConfig } as typeof process.env;
  return validatedConfig;
};
```

### Paso 4: cargar dotenv antes de consumir configuración

En el módulo de configuración:

```ts
import dotenv from 'dotenv';
dotenv.config();

import { validateEnv } from './validate-env';
validateEnv(process.env);
```

Es preferible centralizar la carga y la validación para evitar que distintos módulos lean `process.env` antes de normalizarlo.

### Paso 5: registrar el callback en Nest

```ts
ConfigModule.forRoot({
  isGlobal: true,
  cache: true,
  load: [configuration],
  validate: validateEnv
});
```

Si se conserva la llamada directa de `validateEnv` en `configuration.ts`, documentar que existe una doble invocación o eliminar una de las dos después de verificar que ningún módulo dependa de la validación temprana.

### Paso 6: mantener sincronizados ejemplo y reglas

Verificar en cada cambio:

- Cada variable usada por la aplicación está en `.env.example`.
- Cada variable obligatoria tiene `str()`, `num()`, `port()`, `url()` u otro validador sin default.
- Cada variable opcional tiene un `default` razonable y documentado.
- El nombre, tipo, default y formato coinciden entre el ejemplo, el validador y el consumo.
- No se agregan secretos ni llaves privadas al archivo de ejemplo.

### Paso 7: probar casos positivos y negativos

Como mínimo, probar:

1. Arranque con todas las variables obligatorias válidas.
2. Arranque sin una variable obligatoria: debe fallar.
3. Puerto, número o URL con formato inválido: debe fallar.
4. Variable opcional ausente: debe usar su default.
5. `NODE_ENV` fuera de la lista permitida: debe fallar.
6. Confirmación de que los consumidores reciben los valores normalizados.

## 7. Checklist de implementación

- [ ] `.env.example` documenta el contrato de nombres, sin secretos.
- [ ] `dotenv.config()` se ejecuta antes de leer la configuración.
- [ ] Existe una función `validateEnv` con reglas explícitas.
- [ ] Las variables obligatorias no tienen `default`.
- [ ] Las variables opcionales sí tienen `default` documentado.
- [ ] Los números usan `num` o `port`, no `str`.
- [ ] Las URLs usan `url`.
- [ ] Los valores restringidos usan `choices`.
- [ ] `ConfigModule.forRoot` registra `validate: validateEnv`.
- [ ] La configuración agrupada se consume mediante `ConfigService`.
- [ ] Se probaron faltantes, formatos inválidos y defaults.
- [ ] No se confunde una variable usada directamente con una variable validada.

## 8. Observaciones específicas del microservicio actual

- `.env.example` contiene defaults no sensibles para hacer visible el contrato;
  nunca debe contener secretos o valores operativos reales.
- `NODE_ENV` y `AWS_LOG_ENABLED` son parte explícita del inventario.
- Las variables S3 están comentadas y no están registradas en `validate-env.ts`.
- `DOCUMENT_DB_URI` alimenta `DocumentDBModule`; no se usa una URI local fija en
  la composición de catálogos.
- `tests/validate-env.test.ts` cubre directamente `validateEnv`; la cobertura
  conserva la exclusión de `main.ts` porque el arranque se verifica mediante
  las pruebas HTTP y de contrato.

## 9. Evidencia de validación

La validación local de este cambio produjo la siguiente evidencia:

- `pnpm type-check`: correcto.
- `pnpm lint`: correcto.
- `pnpm architecture`: correcto; no se introdujeron dependencias hacia el
  dominio.
- `pnpm test`: 71 pruebas ejecutadas correctamente; una prueba E2E se omitió
  por no existir `GATEWAY_BASE_URL`.
- `pnpm build`: correcto.
- `pnpm test:contract`: correcto; Bruno confirmó 14 operaciones, casing,
  headers y envelopes.
- La suite dedicada cubre defaults, conversiones, aliases, persistencia
  condicional, monitoreo, errores sanitizados e idempotencia.

No se ejecutaron `pnpm test:e2e` ni `pnpm test:parity` porque no están
configuradas las bases externas requeridas (`GATEWAY_BASE_URL`,
`JAVA_BASE_URL` y `NEST_BASE_URL`). Quedan pendientes las comprobaciones
integradas contra gateway y Java legacy.

También quedan fuera de las pruebas unitarias las verificaciones reales contra
AWS DocumentDB, Secrets Manager, certificados corporativos y red corporativa.
Deben ejecutarse en un ambiente controlado, con secretos inyectados por el
mecanismo corporativo y con logs redactados; ningún valor de token, header,
credencial, llave o PII forma parte de esta evidencia.
