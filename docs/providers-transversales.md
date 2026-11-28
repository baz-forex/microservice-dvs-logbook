# Guía de implementación de providers transversales

## Objetivo

Este documento describe cómo implementar en otro microservicio NestJS los
providers transversales utilizados por `microservice-tdm-superviser`:

- Filtro global para excepciones.
- Interceptor global para estandarizar respuestas exitosas.
- Interceptor global para serializar respuestas.
- Servicio de cache en memoria.

La guía está basada en la implementación vigente del microservicio referencia.
Debe adaptarse al contrato de respuestas, convenciones de folios y necesidades
de cada nuevo servicio; no se deben copiar mensajes, nombres de variables o
dependencias sin validarlos con el contrato de la API destino.

## Resultado esperado

Después de la implementación, el nuevo microservicio debe:

1. Convertir las excepciones en respuestas HTTP con una estructura uniforme.
2. Envolver las respuestas exitosas con un mensaje y un folio de correlación.
3. Aplicar las reglas de `class-transformer` a las respuestas.
4. Disponer de un servicio reutilizable de cache en memoria.
5. Mantener los providers registrados mediante el contenedor de dependencias de
   NestJS.

## 1. Conceptos de NestJS involucrados

Un provider es un componente que NestJS crea y administra mediante inyección de
dependencias. Puede ser una clase, un servicio o una configuración de provider
personalizada.

En este caso se utilizan dos tokens especiales de NestJS:

| Token             | Finalidad                                 |
| ----------------- | ----------------------------------------- |
| `APP_FILTER`      | Registra un filtro de excepciones global. |
| `APP_INTERCEPTOR` | Registra un interceptor global.           |

Los providers registrados con estos tokens son globales aunque estén declarados
en un módulo específico. Esto es diferente de exportar una clase: `exports`
controla la visibilidad entre módulos, mientras que `APP_FILTER` y
`APP_INTERCEPTOR` activan el comportamiento global del framework.

## 2. Dependencias

El microservicio destino debe tener, como mínimo, dependencias equivalentes a
las siguientes:

```json
{
  "dependencies": {
    "@nestjs/common": "^11.1.27",
    "@nestjs/config": "^4.0.0",
    "@nestjs/core": "^11.1.27",
    "class-transformer": "^0.5.1",
    "express-correlation-id": "^3.0.0",
    "node-cache": "^5.1.2",
    "rxjs": "^7.2.0"
  }
}
```

Si el filtro usa una excepción corporativa, el parser de respuestas o un logger
corporativo, también deben agregarse los paquetes correspondientes, por
ejemplo `@gs/errors`.

Instalar usando el package manager y el lockfile del nuevo repositorio:

```bash
pnpm install --frozen-lockfile
```

No se debe agregar Redis, `@nestjs/cache-manager` u otra infraestructura de
cache si el requerimiento únicamente es el cache local en memoria descrito en
esta guía.

## 3. Estructura recomendada

Una estructura equivalente es:

```text
src/
├── app.module.ts
├── config/
│   └── configuration.ts
└── modules/
    └── common/
        └── providers/
            ├── app/
            │   ├── interceptors/
            │   │   └── response.interceptor.ts
            │   └── services/
            │       └── node-cache.service.ts
            ├── classValidator/
            │   ├── interceptors/
            │   │   └── serializer.interceptor.ts
            │   └── providers/
            │       └── serializer-interceptor.provider.ts
            ├── filters/
            │   └── all-exceptions.filter.ts
            └── parsers/
                └── response.parser.ts
```

El nombre `classValidator` se conserva por compatibilidad con el proyecto
referencia, aunque el interceptor de serialización utiliza principalmente
`class-transformer`. En un servicio nuevo se puede usar un nombre más preciso
si no existen imports heredados.

## 4. Implementar el filtro global de excepciones

### 4.1 Crear la clase del filtro

Crear `AllExceptionsFilter` implementando `ExceptionFilter`:

```ts
import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from "@nestjs/common";

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const response = context.getResponse();

    if (exception instanceof HttpException) {
      const status = exception.getStatus();

      response.status(status).json({
        codigo: `${status}.<servicio>`,
        mensaje: exception.message,
        folio: "<folio>",
        detalle: "<detalle>",
      });

      return;
    }

    this.logger.error(exception);
    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      codigo: `${HttpStatus.INTERNAL_SERVER_ERROR}.<servicio>`,
      mensaje: "Operación Fallida, Error interno de servidor.",
      folio: "<folio>",
      detalle: "Error interno de servidor.",
    });
  }
}
```

La implementación real del proyecto referencia contiene lógica adicional para:

- Reconocer `HttpCustomException`.
- Extraer `details`, `detalles` o `detalle`.
- Mapear mensajes por código HTTP.
- Agregar headers corporativos.
- Generar el folio mediante `responseParser`.

Se debe reutilizar el parser corporativo cuando el nuevo microservicio tenga
el mismo contrato de error. No se debe modificar el formato de error solamente
para incorporar estos providers.

### 4.2 Crear el provider global

```ts
import { Provider } from "@nestjs/common";
import { APP_FILTER } from "@nestjs/core";
import { AllExceptionsFilter } from "./all-exceptions.filter";

export const CustomExceptionFilter: Provider = {
  provide: APP_FILTER,
  useClass: AllExceptionsFilter,
};
```

### 4.3 Registrar el provider

Agregar `CustomExceptionFilter` al `providers` del módulo raíz:

```ts
@Module({
  providers: [CustomExceptionFilter],
})
export class AppModule {}
```

No es necesario agregar `app.useGlobalFilters(...)` en `main.ts` cuando se
utiliza `APP_FILTER`. Esta forma es preferible cuando el filtro requiere
inyección de dependencias.

## 5. Implementar el interceptor de respuestas exitosas

### 5.1 Crear el interceptor

```ts
import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from "@nestjs/common";
import { Observable } from "rxjs";
import { map } from "rxjs/operators";
import correlator from "express-correlation-id";

@Injectable()
export class ResponseInterceptor implements NestInterceptor {
  intercept(
    _context: ExecutionContext,
    next: CallHandler,
  ): Observable<unknown> {
    return next.handle().pipe(
      map((data) => {
        const response = {
          mensaje: process.env.RESPONSE_SUCCESS_MESSAGE || "Operación exitosa",
          folio: correlator.getId(),
        };

        return data ? Object.assign(response, { resultado: data }) : response;
      }),
    );
  }
}
```

El comportamiento del proyecto referencia es:

```json
{
  "mensaje": "Operación exitosa",
  "folio": "id-de-correlacion",
  "resultado": {}
}
```

Cuando el resultado es falsy (`null`, `undefined`, `false`, `0` o una cadena
vacía), la implementación actual no agrega `resultado`. Si el contrato del
nuevo servicio exige conservar esos valores, se debe usar una comprobación
explícita, por ejemplo:

```ts
const hasResult = data !== null && data !== undefined;
```

### 5.2 Registrar el interceptor como global

```ts
import { Provider } from "@nestjs/common";
import { APP_INTERCEPTOR } from "@nestjs/core";
import { ResponseInterceptor } from "./response.interceptor";

export const ResponseInterceptorProvider: Provider = {
  provide: APP_INTERCEPTOR,
  useClass: ResponseInterceptor,
};
```

Después, registrarlo en el módulo raíz:

```ts
@Module({
  providers: [ResponseInterceptorProvider],
})
export class AppModule {}
```

### 5.3 Configurar la correlación de solicitudes

El interceptor depende de que el middleware de correlación se haya configurado
antes de recibir solicitudes:

```ts
import correlator from "express-correlation-id";

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);

  app.use(correlator());

  await app.listen(port);
}
```

Si el middleware no está configurado, `correlator.getId()` puede no devolver el
folio esperado. Debe definirse también cómo se propaga el identificador en
headers y logs del nuevo servicio.

## 6. Implementar el interceptor de serialización

### 6.1 Configurar las opciones

Agregar las opciones al factory de configuración:

```ts
import { ClassTransformOptions } from "class-transformer";

export default () => ({
  serializer: {
    excludePrefixes: ["_"],
    enableCircularCheck: true,
    excludeExtraneousValues: true,
    exposeDefaultValues: true,
  } satisfies ClassTransformOptions,
});
```

Las opciones deben ser compatibles con los serializers y DTOs del servicio.
En particular, `excludeExtraneousValues: true` puede ocultar propiedades que
no tengan el decorador `@Expose()` cuando se serialicen instancias de clase.

### 6.2 Crear el interceptor

```ts
import {
  CallHandler,
  ClassSerializerInterceptor,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Reflector } from "@nestjs/core";
import { Observable } from "rxjs";

@Injectable()
export class SerializerInterceptor implements NestInterceptor {
  constructor(
    private readonly reflector: Reflector,
    private readonly configService: ConfigService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const serializer = new ClassSerializerInterceptor(this.reflector, {
      ...this.configService.getOrThrow("serializer"),
    });

    return serializer.intercept(context, next);
  }
}
```

`ConfigModule` debe estar registrado antes y preferentemente como global:

```ts
ConfigModule.forRoot({
  load: [configuration],
  isGlobal: true,
  cache: true,
  validate: validateEnv,
});
```

### 6.3 Crear y registrar el provider

```ts
import { Provider } from "@nestjs/common";
import { APP_INTERCEPTOR } from "@nestjs/core";
import { SerializerInterceptor } from "../interceptors/serializer.interceptor";

export const SerializerInterceptorProvider: Provider = {
  provide: APP_INTERCEPTOR,
  useClass: SerializerInterceptor,
};
```

Registrar el provider:

```ts
@Module({
  providers: [SerializerInterceptorProvider],
})
export class AppModule {}
```

Este interceptor serializa respuestas. No reemplaza el `ValidationPipe` para
validar solicitudes entrantes. Si el servicio también necesita validación,
debe configurarla por separado en `main.ts`.

## 7. Implementar el servicio de cache

### 7.1 Crear `CacheService`

```ts
import { Injectable } from "@nestjs/common";
import NodeCache from "node-cache";

@Injectable()
export class CacheService {
  private readonly cache: NodeCache;

  constructor() {
    this.cache = new NodeCache({
      stdTTL: 100,
      checkperiod: 120,
    });
  }

  set(key: string, value: unknown): void {
    this.cache.set(key, value);
  }

  get<T>(key: string): T | undefined {
    return this.cache.get<T>(key);
  }

  del(key: string): void {
    this.cache.del(key);
  }
}
```

El proyecto referencia declara `get<T>(key): T`; sin embargo, `node-cache`
puede devolver `undefined` cuando la llave no existe o expiró. Para un nuevo
microservicio se recomienda reflejar ese comportamiento en el tipo:

```ts
get<T>(key: string): T | undefined
```

### 7.2 Registrar y exportar el servicio

```ts
@Module({
  providers: [CacheService],
  exports: [CacheService],
})
export class AppModule {}
```

Uso desde otro provider:

```ts
@Injectable()
export class CatalogService {
  constructor(private readonly cacheService: CacheService) {}

  async getCatalog(): Promise<unknown> {
    const cached = this.cacheService.get<unknown>("catalog");

    if (cached !== undefined) {
      return cached;
    }

    const catalog = await this.loadCatalog();
    this.cacheService.set("catalog", catalog);

    return catalog;
  }
}
```

`exports: [CacheService]` no hace que el servicio esté disponible
automáticamente en todos los módulos. Un módulo consumidor debe importar el
módulo que lo exporta. Si se requiere disponibilidad global, se debe crear un
módulo común con `@Global()` y exportar explícitamente el servicio:

```ts
import { Global, Module } from "@nestjs/common";

@Global()
@Module({
  providers: [CacheService],
  exports: [CacheService],
})
export class CommonModule {}
```

Solo se debe usar `@Global()` para servicios realmente transversales; no debe
convertirse en un contenedor de lógica de negocio.

## 8. Registro completo en `AppModule`

Una configuración equivalente a la del proyecto referencia es:

```ts
import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { APP_FILTER, APP_INTERCEPTOR } from "@nestjs/core";

import configuration from "./config/configuration";
import { CacheService } from "./shared/app/services/node-cache.service";
import { ResponseInterceptor } from "./shared/app/interceptors/response.interceptor";
import { SerializerInterceptor } from "./shared/classValidator/interceptors/serializer.interceptor";
import { AllExceptionsFilter } from "./shared/filters/all-exceptions.filter";

@Module({
  imports: [
    ConfigModule.forRoot({
      load: [configuration],
      isGlobal: true,
      cache: true,
    }),
  ],
  providers: [
    {
      provide: APP_FILTER,
      useClass: AllExceptionsFilter,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: ResponseInterceptor,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: SerializerInterceptor,
    },
    CacheService,
  ],
  exports: [CacheService],
})
export class AppModule {}
```

También se pueden declarar los objetos con nombres separados, como hace el
proyecto referencia:

```ts
providers: [
  CustomExceptionFilter,
  ResponseInterceptorProvider,
  SerializerInterceptorProvider,
  CacheService,
];
```

Ambas formas son equivalentes. La forma con constantes facilita reutilizar y
probar individualmente cada definición de provider.

## 9. Interacción entre los componentes

El flujo general es:

```text
Solicitud HTTP
    │
    ├── Middleware de correlación
    │
    ├── Interceptores globales
    │      ├── Ejecución del controlador
    │      ├── Envolvente de respuesta exitosa
    │      └── Serialización de la respuesta
    │
    ├── Respuesta HTTP estandarizada
    │
    └── Si ocurre una excepción:
           AllExceptionsFilter
             └── Respuesta de error estandarizada
```

El servicio de cache no se ejecuta automáticamente por estar registrado. Solo
actúa cuando otro provider lo inyecta y utiliza sus métodos.

El orden final de varios interceptores debe probarse con el contrato real del
servicio, especialmente si el envoltorio de respuesta también debe someterse a
las reglas de serialización.

## 10. Pruebas recomendadas

### 10.1 Pruebas unitarias

Verificar como mínimo:

- `AllExceptionsFilter` transforma `HttpException` en el formato esperado.
- Las excepciones desconocidas retornan `500`.
- `ResponseInterceptor` agrega `mensaje`, `folio` y `resultado`.
- La respuesta de datos falsy cumple el contrato definido.
- `SerializerInterceptorProvider` usa `APP_INTERCEPTOR`.
- `CustomExceptionFilter` usa `APP_FILTER`.
- `CacheService` guarda, recupera y elimina valores.
- Los valores expirados no se devuelven.

Ejemplo para validar la definición de un provider:

```ts
expect(ResponseInterceptorProvider.provide).toBe(APP_INTERCEPTOR);
expect(ResponseInterceptorProvider.useClass).toBe(ResponseInterceptor);
```

### 10.2 Prueba de integración HTTP

Probar un endpoint real y confirmar:

```json
{
  "mensaje": "Operación exitosa",
  "folio": "...",
  "resultado": {}
}
```

También probar:

- Error `400`.
- Error `404`.
- Error `401` o `403`, si aplica.
- Error inesperado `500`.
- Propiedades excluidas por serialización.
- Respuesta `204 No Content`, si el servicio la utiliza.

### 10.3 Comandos de validación

Ejecutar los scripts definidos por el nuevo repositorio. En un proyecto con
las mismas convenciones:

```bash
pnpm ts:check
pnpm lint
pnpm test
pnpm build
```

Si existe una validación de cobertura:

```bash
pnpm test:cov:check
```

## 11. Consideraciones y riesgos

### Contrato de errores

El filtro global puede cambiar la respuesta visible de todos los endpoints.
Antes de habilitarlo, comparar el contrato actual del microservicio y agregar
pruebas de caracterización.

### Mensajes y códigos

No reutilizar literalmente los valores del proyecto referencia, excepto el primero:

- Portal-Divisas-Configuraciones-Catalogos.
- Mensajes de negocio.
- URL de información.
- Nombre de headers.

Deben corresponder al dominio y contrato del nuevo microservicio.

### Cache local

`node-cache` es adecuado para datos temporales y de bajo riesgo dentro de una
sola instancia. No es adecuado por sí solo cuando:

- Hay múltiples réplicas que deben compartir el mismo cache.
- Se requiere persistencia después de reinicios.
- El dato debe invalidarse desde otro servicio.
- Se necesita coordinación distribuida.

En esos casos se requiere una solución distribuida autorizada, como Redis, con
su propio diseño de expiración, invalidación, seguridad y observabilidad.

### Respuestas falsy

La implementación referencia usa una condición booleana para decidir si agrega
`resultado`. Esto puede omitir valores válidos como `0`, `false` o `''`.
Confirmar el contrato antes de replicar el comportamiento.

### Inyección innecesaria

No inyectar `CacheService` en `ResponseInterceptor` si el interceptor no lo
utiliza. En el proyecto referencia se conserva esa dependencia, pero para un
microservicio nuevo se recomienda eliminarla o implementar explícitamente una
política de cache; registrar un servicio no implica que las respuestas se
cacheen.

## 12. Checklist de implementación

- [ ] Se validó el contrato de respuestas exitosas del nuevo microservicio.
- [ ] Se validó el contrato de respuestas de error.
- [ ] Se agregaron únicamente las dependencias necesarias.
- [ ] Se configuró el middleware de correlación antes de recibir solicitudes.
- [ ] Se implementó `AllExceptionsFilter`.
- [ ] Se registró el provider con `APP_FILTER`.
- [ ] Se implementó `ResponseInterceptor`.
- [ ] Se registró el provider con `APP_INTERCEPTOR`.
- [ ] Se definieron las opciones de serialización.
- [ ] Se implementó `SerializerInterceptor`.
- [ ] Se registró el segundo provider con `APP_INTERCEPTOR`.
- [ ] Se implementó `CacheService` solo si el servicio lo necesita.
- [ ] Se definió si el cache será local o distribuido.
- [ ] Se exportó `CacheService` desde el módulo correcto.
- [ ] Se agregaron pruebas de éxito, error, serialización y cache.
- [ ] Se ejecutaron `ts:check`, `lint`, `test` y `build`.

## Referencias del proyecto base

- [`src/app.module.ts`](../../src/app.module.ts)
- [`src/main.ts`](../../src/main.ts)
- [`src/shared/filters/all-exceptions.filter.ts`](../../src/shared/filters/all-exceptions.filter.ts)
- [`src/shared/app/interceptors/response.interceptor.ts`](../../src/shared/app/interceptors/response.interceptor.ts)
- [`src/shared/classValidator/interceptors/serializer.interceptor.ts`](../../src/shared/classValidator/interceptors/serializer.interceptor.ts)
- [`src/shared/classValidator/providers/serializer-interceptor.provider.ts`](../../src/shared/classValidator/providers/serializer-interceptor.provider.ts)
- [`src/shared/app/services/node-cache.service.ts`](../../src/shared/app/services/node-cache.service.ts)
- [`src/config/configuration.ts`](../../src/config/configuration.ts)
