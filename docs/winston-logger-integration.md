# Guía de integración de `WinstonModule` y `@gs/logger`

## Objetivo

Esta guía explica la integración de logging usada por este microservicio y sirve como referencia para incorporarla en otros microservicios NestJS.

## Repositorio de referencia para IA

Usa el siguiente repositorio como referencia de implementación cuando una IA deba integrar o revisar este patrón en otro microservicio:

```text
/Users/phinder2024/Devs/BAZ/backend/TDM_COINPRO/microservice-tdm-superviser
```

La implementación de referencia corresponde a estos archivos:

- `src/main.ts`: bootstrap de Nest, `WinstonModule`, correlación y middleware HTTP.
- `src/app.module.ts`: registro condicional de `MonitoringModule`.
- `package.json`: dependencias y versiones declaradas.
- `.env.example`: variables de ambiente disponibles para el servicio.
- `node_modules/@gs/logger`: implementación instalada de la versión corporativa usada localmente.

Al usar este repositorio como referencia, la IA debe comparar primero las versiones de NestJS, Node, `@gs/logger`, `nest-winston` y `express-winston` del microservicio destino. Debe conservar los contratos corporativos de logging, revisar las diferencias de configuración y proponer explícitamente cualquier adaptación; no debe copiar rutas, credenciales, nombres de servicio ni valores de ambiente específicos de este repositorio.

La integración combina tres piezas:

1. `WinstonModule.createLogger(loggerConfig)` conecta Winston con el logger interno de NestJS.
2. `express-winston.logger(loggerHttpConfig)` registra las solicitudes y respuestas HTTP.
3. `MonitoringModule` de `@gs/logger` habilita el ciclo corporativo de persistencia y envío de archivos de log cuando `AWS_LOG_ENABLED` no está desactivado.

La fuente de verdad para implementar el patrón es el código del proyecto y las exportaciones reales de `@gs/logger@0.1.1`. El README publicado por algunas versiones del paquete puede mencionar `@gs/monitoring`; en este repositorio el paquete correcto es `@gs/logger`.

## 1. ¿Qué hace la línea 22 de `main.ts`?

La línea relevante es:

```ts
const app = await NestFactory.create(AppModule, {
  logger: WinstonModule.createLogger(loggerConfig)
});
```

`NestFactory.create` acepta una instancia compatible con `LoggerService` en la propiedad `logger`. Al pasar el resultado de `WinstonModule.createLogger(loggerConfig)`, Nest deja de enviar sus mensajes de framework al logger predeterminado y utiliza un adaptador basado en Winston.

Esto incluye, entre otros, mensajes de:

- inicialización de Nest;
- descubrimiento de módulos y rutas;
- errores del ciclo de vida;
- arranque y cierre de la aplicación;
- llamadas a `Logger` de Nest realizadas por el código de la aplicación.

La línea no registra por sí sola cada request HTTP. Esa responsabilidad pertenece al middleware `express-winston` que se instala después:

```ts
app.use(expressWinston.logger(loggerHttpConfig));
```

Por eso hay dos flujos complementarios:

```text
Nest/framework + Logger de Nest
              │
              └── WinstonModule.createLogger(loggerConfig)
                              │
                              └── formato corporativo + consola + archivo temporal

Request/response Express
              │
              └── expressWinston.logger(loggerHttpConfig)
                              │
                              └── método, URL, status, body, duración y correlation ID
```

## 2. ¿Por qué usar Winston?

El logger básico de Nest es suficiente para desarrollo, pero Winston permite centralizar reglas que normalmente son necesarias en producción:

- niveles (`info`, `warn`, `error`, `debug`, `verbose`);
- transports, por ejemplo consola o archivos;
- formatos estructurados y serialización consistente;
- metadatos de request y response;
- correlación entre mensajes de una misma solicitud;
- rotación y envío de archivos a un almacenamiento centralizado.

Nest documenta que un logger personalizado se proporciona mediante la opción `logger` de `NestFactory.create`. `nest-winston` implementa ese adaptador para Winston. Referencias: [Logger de NestJS](https://docs.nestjs.com/techniques/logger) y [nest-winston](https://www.npmjs.com/package/nest-winston).

## 3. Cómo funciona esta implementación

### 3.1 `loggerConfig`: logs de Nest y de aplicación

`loggerConfig` se importa desde `@gs/logger` y se entrega a `WinstonModule.createLogger`.

En la versión instalada del paquete, el formato corporativo:

- agrega timestamp;
- normaliza el nivel a mayúsculas;
- convierte mensajes y objetos a texto serializado;
- incorpora el valor disponible de `express-correlation-id`;
- construye un objeto con la forma `log_data`;
- conserva `responseTime`, `TiempoTotal` o `totalTime` cuando existen;
- escribe el resultado en el transport de consola;
- agrega una línea al archivo temporal que posteriormente puede procesar el monitoreo.

El resultado conceptual tiene esta forma:

```json
{
  "log_data": {
    "fecha": "2026-11-27 12:34:56",
    "Level": "INFO",
    "Mensaje": "[correlation-id] Mensaje de aplicación",
    "servicios": [],
    "TiempoTotal": 0
  }
}
```

El formato y los nombres son responsabilidad de `@gs/logger`; un microservicio consumidor no debe duplicarlos ni crear un formato incompatible sin autorización.

### 3.2 `loggerHttpConfig`: logs de HTTP

`express-winston` crea un middleware que espera a que termine la solicitud y genera un evento con información de request y response. La configuración corporativa registra, entre otros:

- URL y URL original;
- método HTTP;
- headers;
- versión HTTP;
- query y body;
- body de la respuesta;
- status code;
- tiempo de respuesta;
- correlation ID.

En este proyecto el middleware se registra después de `correlator()`:

```ts
app.use(correlator());
app.use(expressWinston.logger(loggerHttpConfig));
```

Ese orden es importante: el logger obtiene el ID mediante `getId()`, por lo que el contexto de correlación debe existir antes de generar el log HTTP.

### 3.3 `MonitoringModule` y envío a AWS

`AppModule` registra el módulo de monitoreo de forma condicional:

```ts
const monitoringModules =
  process.env.AWS_LOG_ENABLED === 'false' ? [] : [MonitoringModule];
```

Cuando se registra, el servicio corporativo de logging puede leer el archivo temporal, rotarlo al alcanzar el tamaño configurado y enviarlo a S3 según el intervalo definido. La configuración expuesta por el paquete contempla:

| Variable | Uso | Valor por defecto del paquete |
| --- | --- | --- |
| `AWS_LOG_ENABLED` | Activa o desactiva `MonitoringModule` en la aplicación | Se evalúa en `AppModule`; solo la cadena `false` lo desactiva |
| `AWS_LOG_REGION` | Región de AWS para el logger | `us-east-1` |
| `AWS_LOG_BUCKET` | Bucket destino | Vacío; debe proporcionarse en ambientes que envían logs |
| `AWS_LOG_PREFIX` | Prefijo de objetos en S3 | Vacío |
| `AWS_LOG_MAX_SIZE` | Tamaño máximo del archivo en MB | `5` |
| `AWS_LOG_UPLOAD_INTERVAL` | Intervalo de envío en milisegundos | `10000` |
| `TEMP_FILES_PATH` | Directorio de archivos temporales | `/tmp/tmp-files` |

Los valores requeridos por el ambiente deben validarse con la configuración propia del microservicio. No se deben guardar credenciales AWS en `.env`, código fuente o documentación.

## 4. Integración paso a paso en otro microservicio

### Paso 1: instalar dependencias

Usa las versiones compatibles con la plataforma corporativa y el lockfile del servicio:

```bash
pnpm add @gs/logger nest-winston express-winston express-correlation-id
pnpm install --frozen-lockfile
```

`@gs/logger` es un paquete privado. El proyecto debe tener acceso al registro corporativo y su scope `@gs` configurado.

### Paso 2: registrar el módulo de monitoreo

En `app.module.ts`:

```ts
import { MonitoringModule } from '@gs/logger';
import { Module } from '@nestjs/common';

const monitoringModules =
  process.env.AWS_LOG_ENABLED === 'false' ? [] : [MonitoringModule];

@Module({
  imports: [
    ...monitoringModules
    // módulos de la aplicación
  ]
})
export class AppModule {}
```

Si el servicio no enviará logs a AWS, puede desactivar el módulo con `AWS_LOG_ENABLED=false`, pero debe confirmar que exista otro mecanismo para conservar los logs requeridos por operación y auditoría.

### Paso 3: configurar el bootstrap

En `main.ts`:

```ts
import { loggerConfig, loggerHttpConfig } from '@gs/logger';
import { NestFactory } from '@nestjs/core';
import * as expressWinston from 'express-winston';
import correlator from 'express-correlation-id';
import { WinstonModule } from 'nest-winston';
import { AppModule } from './app.module';

const app = await NestFactory.create(AppModule, {
  logger: WinstonModule.createLogger(loggerConfig)
});

app.use(correlator());
app.use(expressWinston.logger(loggerHttpConfig));
```

El middleware de correlación debe instalarse antes del middleware HTTP de Winston. Coloca ambos antes de los controladores y conserva el orden de middlewares de seguridad, body parsing y prefijo global según las necesidades del servicio.

### Paso 4: declarar variables de ambiente

En `.env.example`, sin valores secretos:

```env
AWS_LOG_ENABLED=true
AWS_LOG_REGION=us-east-1
AWS_LOG_BUCKET=
AWS_LOG_PREFIX=
AWS_LOG_MAX_SIZE=5
AWS_LOG_UPLOAD_INTERVAL=10000
TEMP_FILES_PATH=/tmp/tmp-files
```

La aplicación debe validar las variables obligatorias antes de arrancar. El valor de `TEMP_FILES_PATH` debe existir y tener permisos de escritura en el runtime.

### Paso 5: usar el logger dentro de la aplicación

El código puede continuar usando `Logger` de Nest:

```ts
import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class ExampleService {
  private readonly logger = new Logger(ExampleService.name);

  execute(): void {
    this.logger.log('Operación iniciada');
    this.logger.warn('Advertencia de negocio');
    this.logger.error('Operación fallida');
  }
}
```

El adaptador configurado en `NestFactory` centraliza el logging del framework. No es necesario importar directamente una instancia de Winston en cada clase.

## 5. Consideraciones y riesgos

### Datos sensibles

`loggerHttpConfig` incluye `headers`, `query`, `body` y body de respuesta. En
este servicio `src/common/http-logger.ts` aplica sanitización recursiva antes de
entregar la metadata a `express-winston`; no modifica el body real de Express.
Se redactan headers de autorización/proxy, tokens, contraseñas, secretos,
llaves, credenciales, PII y campos financieros o de payload (`id`,
`descripcion`, `resultado`, `limites`, cuentas, tarjetas, montos y equivalentes).
Solo debe ampliarse la lista de campos redactados, nunca sustituirse por el
registro de headers o cuerpos completos.

### Doble registro

No registres simultáneamente un middleware HTTP equivalente y `express-winston` sin una razón explícita: podrías duplicar eventos, aumentar costos y dificultar la investigación de incidentes.

### Directorio temporal no utilizable

Cuando el monitoreo está habilitado, `TEMP_FILES_PATH` se valida antes de
`listen`. El servicio intenta crear el directorio si no existe y comprueba que
sea un directorio escribible. Si falla, el arranque termina con
`TEMP_FILES_PATH` como contexto accionable, sin imprimir la ruta, secretos ni
valores de ambiente.

### Bootstrap y correlation ID

Los mensajes emitidos durante el arranque, antes de que exista una solicitud HTTP, normalmente no tienen correlation ID. Esto es esperado. Los logs de request sí deben tenerlo cuando el middleware se instaló correctamente.

### Compatibilidad de formatos

No cambies `log_data`, `Level`, `Mensaje` o `TiempoTotal` de manera local. Los consumidores operativos y el proceso de envío pueden depender de esos nombres.

### Errores al iniciar

Si falla la inicialización de AWS, del directorio temporal o de la configuración, el servicio debe fallar de forma visible y entregar un mensaje accionable. No ocultes el error sustituyendo silenciosamente el logger corporativo por `console.log`.

## 6. Lista de verificación

- [ ] `@gs/logger`, `nest-winston`, `express-winston` y `express-correlation-id` están instalados con versiones compatibles.
- [ ] `MonitoringModule` está registrado solo cuando corresponde al ambiente.
- [ ] `WinstonModule.createLogger(loggerConfig)` se pasa a `NestFactory.create`.
- [ ] `correlator()` se registra antes de `expressWinston.logger(...)`.
- [ ] Las variables AWS y del directorio temporal están documentadas y validadas.
- [ ] El directorio temporal existe y es escribible.
- [ ] Se revisó la exposición de headers, request body y response body.
- [ ] Se comprobó que una solicitud genera un log HTTP con método, URL, status, duración y correlation ID.
- [ ] Se comprobó que un log de Nest o de aplicación usa el formato corporativo.
- [ ] Se verificó el comportamiento con `AWS_LOG_ENABLED=false` y con el envío habilitado.

## 7. Verificación recomendada

Desde el microservicio:

```bash
pnpm ts:check
pnpm lint
pnpm build
pnpm test
```

En una prueba manual o de integración, valida al menos:

1. el servicio inicia sin errores de configuración;
2. una ruta HTTP produce un único registro de request/response;
3. el mismo correlation ID aparece en los logs de esa solicitud;
4. los errores conservan nivel `ERROR` y contexto suficiente;
5. el archivo temporal recibe contenido cuando el logging está habilitado;
6. la rotación/envío no bloquea el procesamiento de requests.

## 8. Referencias del proyecto

- Bootstrap: `src/main.ts`.
- Registro de monitoreo: `src/app.module.ts`.
- Dependencias: `package.json`.
- Paquete corporativo: `@gs/logger@0.1.1`.
- Configuración pública del paquete: `node_modules/@gs/logger/dist/modules/logger/configuration.js`.
- Transportes corporativos: `node_modules/@gs/logger/dist/modules/logger/transports/`.
