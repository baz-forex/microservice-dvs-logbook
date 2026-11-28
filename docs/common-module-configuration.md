# Guía de implementación de `CommonModule`

## Objetivo

`CommonModule` concentra integraciones transversales que pueden ser reutilizadas por los módulos funcionales de una aplicación NestJS:

- `HttpModule` de `@nestjs/axios` para consumir APIs HTTP.
- `HealthModule` de `@gs/health` para endpoints básicos de salud y estatus.
- `ProxyModule` de `@gs/proxy` para autenticación mediante el proxy corporativo.
- `CryptoModule` de `@gs/crypto` para cifrado, descifrado y servicios criptográficos.
- `MongooseModule.forFeature([])` como punto de extensión para modelos Mongoose compartidos.

Esta guía está basada en la integración existente en el proyecto referencia: [SUPERVISER](/Users/phinder2024/Devs/BAZ/backend/TDM_COINPRO/microservice-tdm-superviser) y sirve para implementar el mismo patrón en otros microservicio.

## 1. Dependencias

Agregar las dependencias de ejecución necesarias:

```json
{
  "dependencies": {
    "@gs/crypto": "0.1.1",
    "@gs/health": "0.1.1",
    "@gs/proxy": "0.1.1",
    "@nestjs/axios": "^4.0.0",
    "@nestjs/common": "^11.1.27",
    "@nestjs/config": "^4.0.0",
    "@nestjs/mongoose": "^11.0.0",
    "mongoose": "^7.8.9"
  }
}
```

Instalar con el registro corporativo y el lockfile del proyecto:

```bash
sh ./downloadeps.sh
```

Los paquetes `@gs/*` son privados. El proyecto debe tener acceso al Artifactory corporativo configurado para el scope `@gs`.

## 2. Implementar el módulo común

Crear un módulo común global:

```ts
import { CryptoModule } from "@gs/crypto";
import { HealthModule } from "@gs/health";
import { ProxyModule } from "@gs/proxy";
import { HttpModule } from "@nestjs/axios";
import { Global, Module } from "@nestjs/common";
import { MongooseModule } from "@nestjs/mongoose";

@Global()
@Module({
  imports: [
    HttpModule,
    HealthModule,
    ProxyModule,
    CryptoModule,
    MongooseModule.forFeature([]),
  ],
  controllers: [],
  providers: [],
  exports: [HttpModule, HealthModule, ProxyModule, CryptoModule],
})
export class CommonModule {}
```

Registrar `CommonModule` desde `AppModule`:

```ts
@Module({
  imports: [
    // módulos funcionales...
    CommonModule,
  ],
})
export class AppModule {}
```

### Consideraciones sobre `@Global()`

`@Global()` permite que los módulos exportados estén disponibles para los demás módulos después de registrar `CommonModule` una vez. Aun así, los usos de decoradores como `ProxyAuthGuard` y `UseEncryptionV2` se importan explícitamente desde sus paquetes en cada controlador.

No se deben agregar todos los providers de negocio al módulo común. Solo deben colocarse ahí integraciones realmente transversales.

## 3. Configuración base de la aplicación

El proyecto carga variables mediante `dotenv`, valida el entorno con `envalid` y registra un `ConfigModule` global:

```ts
import { ConfigModule } from "@nestjs/config";

@Module({
  imports: [
    ConfigModule.forRoot({
      load: [configuration],
      isGlobal: true,
      cache: true,
      validate: validateEnv,
    }),
    CommonModule,
  ],
})
export class AppModule {}
```

La configuración general debe cargar antes de iniciar la aplicación y debe mantener los nombres de variables que esperan los paquetes corporativos.

## 4. `HttpModule`: consumo de APIs HTTP

`HttpModule` se registra en `CommonModule` para compartir el cliente HTTP de NestJS.

Uso en un servicio:

```ts
import { HttpService } from "@nestjs/axios";
import { Injectable } from "@nestjs/common";
import { firstValueFrom } from "rxjs";

@Injectable()
export class ExternalCatalogService {
  constructor(private readonly httpService: HttpService) {}

  async getCatalog(url: string): Promise<unknown> {
    const response = await firstValueFrom(this.httpService.get(url));
    return response.data;
  }
}
```

Si se requieren timeouts, headers o `baseURL` específicos, configurar un módulo dedicado con `HttpModule.register(...)` o `HttpModule.registerAsync(...)` en el contexto que consume la API. No asumir que el registro global conoce la configuración de todos los servicios externos.

En este proyecto `HttpModule` está registrado como infraestructura común, pero no hay un `HttpService` utilizado directamente por el código de negocio actual.

## 5. `HealthModule`: salud y estatus básicos

Importar y registrar:

```ts
import { HealthModule } from "@gs/health";

@Module({
  imports: [HealthModule],
  exports: [HealthModule],
})
export class CommonModule {}
```

El paquete usa `MICROSERVICE_VERSION` y expone automáticamente dos controladores. Si la aplicación usa versionado URI y un prefijo global:

```ts
app.enableVersioning({
  type: VersioningType.URI,
});

app.setGlobalPrefix(prefix);
```

Con esta configuración:

```env
MICROSERVICE_PREFIX=/portal-divisas/configuraciones/catalogos
MICROSERVICE_VERSION=1
```

las rutas son:

```text
GET /portal-divisas/configuraciones/catalogos/v1/health
GET /portal-divisas/configuraciones/catalogos/v1/status
```

`/health` retorna un estado básico `Ok`. `/status` retorna un resultado vacío en la versión `0.1.1`.
Estos endpoints no representan readiness: no comprueban MongoDB, DocumentDB,
SQS ni APIs externas.

### Limitaciones de `@gs/health@0.1.1`

- No comprueba MongoDB, DocumentDB, SQS ni APIs externas.
- No separa realmente liveness y readiness.
- No requiere crear un controlador adicional para sus endpoints básicos.
- Los endpoints se documentan automáticamente en Swagger bajo `Salud` y `Estatus`.

Si el nuevo microservicio requiere readiness real, debe implementar checks de dependencias explícitos o confirmar con el equipo corporativo si existe una versión posterior del paquete.

## 6. `ProxyModule`: autenticación corporativa

Registrar el módulo:

```ts
import { ProxyModule } from "@gs/proxy";

@Module({
  imports: [ProxyModule],
  exports: [ProxyModule],
})
export class CommonModule {}
```

Variables que el paquete puede leer:

```env
PROXY_AUTH_USER=<usuario-si-se-usa-ProxyGuard>
PROXY_AUTH_PASSWORD=<password-si-se-usa-ProxyGuard>
PROXY_AUTH_URL=<url-de-autenticacion-si-se-usa-ProxyGuard>
PROXY_SECRET_KEY=<secreto-del-proxy>
PROXY_HEADER_NAME=<header-que-contiene-el-jwt>
COMMONS_APIGEE_URL=<url-del-servicio-de-credenciales>
```

Para proteger un controlador con el JWT entregado por el proxy corporativo:

```ts
import { Controller, Get, UseGuards } from "@nestjs/common";
import { ProxyAuthGuard } from "@gs/proxy";

@Controller({
  path: "catalogs",
  version: "1",
})
export class CatalogsController {
  @Get()
  @UseGuards(ProxyAuthGuard)
  findAll(): unknown[] {
    return [];
  }
}
```

En este proyecto, `ProxyAuthGuard` se aplica explícitamente en los endpoints protegidos. Registrar `ProxyModule` no protege automáticamente todos los controladores.

Nota: Valora si es más conveniente seguir usando `CorporateProxyGuard`.

`@gs/proxy` también expone `ProxyGuard`, pero debe elegirse según el flujo corporativo requerido. No sustituir un guard por otro sin confirmar cómo se obtiene y valida el token.

## 7. `CryptoModule`: cifrado y descifrado

Registrar el módulo:

```ts
import { CryptoModule } from "@gs/crypto";

@Module({
  imports: [CryptoModule],
  exports: [CryptoModule],
})
export class CommonModule {}
```

Variables principales:

```env
SECURITY_HEADER_NAME=<header-de-seguridad>
SECURITY_SERVICE_URL=<url-del-servicio-de-seguridad>
SECURITY_PREFIX=<prefijo-del-servicio-de-seguridad>
SECURITY_SERVICE_KEYS_PATH=<ruta-para-obtener-las-llaves>
SECURITY_SERVICE_VERSION=<version-del-servicio-de-seguridad>
SECURITY_ENCRYPTION_SYMMETRIC_KEY=<llave-simetrica>
SECURITY_ENCRYPTION_HMACKEY=<llave-hmac>
PROXY_HEADER_NAME=<header-del-proxy>
PROXY_SECRET_KEY=<secreto-del-proxy>
SECURITY_PGP_PASSPHRASE=<frase-pgp-si-aplica>
HMAC_ENCRYPTION_KEY=<llave-hmac-opcional>
HMAC_ENCRYPTION_VALUE=<valor-hmac-opcional>
```

El paquete también puede leer llaves de hashing y llaves asimétricas según el flujo utilizado. Los nombres y valores deben confirmarse con el contrato corporativo vigente; nunca colocar secretos reales en código, fixtures o documentación versionada.

### Aplicar autenticación y cifrado en un controlador

En este proyecto los endpoints protegidos combinan el guard del proxy con el decorador de cifrado:

```ts
import { UseGuards } from '@nestjs/common';
import { UseEncryptionV2 } from '@gs/crypto';
import { ProxyAuthGuard } from '@gs/proxy';

@UseGuards(ProxyAuthGuard)
@UseEncryptionV2(ValuesToDecrypt, ValuesToEncrypt)
async create(body: CreateDto): Promise<unknown> {
  // ejecutar caso de uso
}
```

Las colecciones de campos a descifrar y cifrar deben definirse para cada contrato. El proyecto mantiene ejemplos en `src/modules/*/presentation/encryption/`.

No aplicar cifrado genérico a todos los campos sin identificar primero qué valores entran cifrados, qué valores salen cifrados y qué algoritmo exige el consumidor.

### Servicios criptográficos

Para lógica de infraestructura que necesite cifrado asimétrico, se puede inyectar `AsymmetricCryptoService`:

```ts
import { AsymmetricCryptoService } from "@gs/crypto";
import { Injectable } from "@nestjs/common";

@Injectable()
export class AsymmetricCryptoAdapter {
  constructor(
    private readonly asymmetricCryptoService: AsymmetricCryptoService,
  ) {}
}
```

Los servicios criptográficos deben permanecer en infraestructura o adaptadores; no deben filtrarse al dominio ni a las entidades de negocio.

## 8. `MongooseModule`: modelos compartidos y persistencia

La conexión a MongoDB se registra una sola vez en `AppModule`:

```ts
import { MongooseModule } from "@nestjs/mongoose";

@Module({
  imports: [MongooseModule.forRoot(process.env.DOCUMENT_DB_URI), CommonModule],
})
export class AppModule {}
```

`MongooseModule.forFeature([])` en `CommonModule` no crea modelos; únicamente deja un punto de extensión. Los modelos deben registrarse en el módulo funcional que los usa:

```ts
@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: Catalog.name,
        schema: CatalogSchema,
      },
    ]),
  ],
})
export class CatalogModule {}
```

No mover todos los esquemas al módulo común. Cada bounded context o módulo funcional debe registrar sus propios modelos y exponer repositorios o adaptadores, no documentos Mongoose directamente al dominio.

En este proyecto la conexión local activa está codificada actualmente como:

```ts
MongooseModule.forRoot("mongodb://localhost:27019");
```

Para otro proyecto, confirmar primero si se usa MongoDB local o DocumentDB. No asumir que `DOCUMENT_DB_URI` modifica automáticamente una conexión que esté codificada en `AppModule`.

## 9. Variables mínimas del entorno

La lista exacta depende de los módulos que se habiliten, pero una plantilla base puede ser:

```env
NODE_ENV=development

MICROSERVICE_URL=http://localhost:5050
MICROSERVICE_PORT=4051
MICROSERVICE_PREFIX=/api
MICROSERVICE_VERSION=1

DOCUMENT_DB_URI=mongodb://localhost:27019

PROXY_SECRET_KEY=<secreto>
PROXY_HEADER_NAME=<header>

SECURITY_HEADER_NAME=<header>
SECURITY_SERVICE_URL=<url>
SECURITY_PREFIX=<prefijo>
SECURITY_SERVICE_KEYS_PATH=<ruta>
SECURITY_SERVICE_VERSION=<version>
SECURITY_ENCRYPTION_SYMMETRIC_KEY=<secreto>
SECURITY_ENCRYPTION_HMACKEY=<secreto>
```

`PROXY_AUTH_USER`, `PROXY_AUTH_PASSWORD`, `PROXY_AUTH_URL`, `COMMONS_APIGEE_URL` y `SECURITY_PGP_PASSPHRASE` deben agregarse cuando el flujo concreto los utilice.

En este microservicio `HttpModule` queda disponible desde `CommonModule`, pero no
se configura con una URL o credencial global. Cada adaptador de infraestructura
que consuma una API externa debe definir su propio `baseURL`, timeout y headers,
traducir la respuesta a un puerto y evitar importar HTTP desde `domain`.

El smoke operativo usa `PORT` para la escucha local y construye la ruta de health
con `MICROSERVICE_PREFIX` y `MICROSERVICE_VERSION`; la respuesta esperada es
`"Ok"`, no una readiness de dependencias.

## 10. Orden recomendado de implementación

1. Confirmar versiones compatibles de NestJS, `@nestjs/axios`, Mongoose y los paquetes corporativos.
2. Configurar el acceso al Artifactory privado.
3. Agregar las dependencias y ejecutar la instalación con lockfile.
4. Crear `CommonModule` con `@Global()`.
5. Registrar `HttpModule`, `HealthModule`, `ProxyModule`, `CryptoModule` y `MongooseModule.forFeature([])`.
6. Exportar solo los módulos transversales que serán consumidos por otros módulos.
7. Registrar `CommonModule` desde `AppModule`.
8. Cargar y validar las variables de entorno antes de crear la aplicación.
9. Registrar la conexión raíz con `MongooseModule.forRoot(...)` en `AppModule`.
10. Aplicar `ProxyAuthGuard` explícitamente en los controladores protegidos.
11. Aplicar `UseEncryptionV2` solo en endpoints cuyo contrato requiera cifrado.
12. Registrar los modelos con `MongooseModule.forFeature(...)` en sus módulos funcionales.
13. Verificar `/v{version}/health`, `/v{version}/status`, Swagger y un endpoint protegido.
14. Ejecutar `pnpm ts:check`, `pnpm lint`, las pruebas y el build.

## 11. Errores que deben evitarse

- Registrar `CommonModule` pero olvidar importarlo desde `AppModule`.
- Creer que `@Global()` protege automáticamente los endpoints con `ProxyAuthGuard`.
- Usar `@gs/health` como readiness de MongoDB o de servicios externos.
- Configurar `DOCUMENT_DB_URI` y asumir que cambia una conexión codificada con `forRoot(...)`.
- Registrar todos los esquemas Mongoose dentro de `CommonModule`.
- Pasar documentos Mongoose al dominio o a los casos de uso.
- Agregar secretos reales a `.env.example`, fixtures, código o documentación versionada.
- Aplicar cifrado sin revisar el contrato de campos, algoritmos y encabezados del consumidor.
- Reemplazar `ProxyAuthGuard` por `ProxyGuard` sin confirmar el flujo de autenticación requerido.

## Referencias de esta implementación

- Módulo común: `src/modules/common/common.module.ts`
- Módulo raíz: `src/app.module.ts`
- Bootstrap, versionado y prefijo HTTP: `src/main.ts`
- Validación de variables: `src/validate-env.ts`
- Configuración general: `src/config/configuration.ts`
- Configuración de Swagger: `src/config/swagger.config.ts`
- Ejemplo de autenticación y cifrado: `documents/auth-api-mechanism.md`
- Paquetes corporativos: `documents/corporate-packages.md`
- Módulo instalado de salud: `node_modules/@gs/health`
