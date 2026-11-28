# Diagnóstico del `401` al consultar las llaves

## Respuesta corta

El mensaje de la captura es producido por el paquete privado `@gs/crypto@0.1.1`, específicamente por `KeysService`.

La cadena completa se arma en tres capas:

| Parte observable | Componente responsable |
| --- | --- |
| `detalle: ["Ocurrió un error al consultar las llaves."]` | `KeysService` de `@gs/crypto` |
| Excepción `401` | `UnauthorizedCustomException` de `@gs/errors` |
| `mensaje`, `codigo`, `folio`, `info`, headers `x-*` y JSON final | `HttpExceptionFilter` y `parseCorporateUnauthorizedError` de este repositorio |

Por lo tanto, no es un mensaje generado por el caso de uso de configuraciones ni por MongoDB. La falla ocurre antes de entrar al controlador y al caso de uso, durante la obtención de las llaves de seguridad.

## Flujo que genera la respuesta

```text
Cliente
  |
  | PROXY_HEADER_NAME + SECURITY_HEADER_NAME (normalmente x-id-acceso)
  v
ProxyAuthGuard (@gs/proxy)
  | valida la firma del JWT del proxy
  v
KeysGuard (@gs/crypto, agregado por @UseEncryptionV2)
  | llama al servicio de seguridad para obtener las llaves
  | si el GET falla, lanza UnauthorizedCustomException
  v
HttpExceptionFilter (aplicación)
  | asigna el mensaje general de 401 y conserva el detalle público
  v
parseCorporateUnauthorizedError (aplicación)
  | genera código, folio ObjectId, URL info, headers y body
  v
HTTP 401
```

## Evidencia en el código

### 1. La ruta activa usa `@UseEncryptionV2`

Las rutas protegidas aplican ambos mecanismos:

```ts
@UseGuards(ProxyAuthGuard)
@UseEncryptionV2(ValuesToDecryptDetails, ValuesToEncryptChannelProduct)
```

Un ejemplo es [get-configuration-channel-product.controller.ts](../src/modules/channel-product/presentation/controllers/get-configuration-channel-product.controller.ts:51). También se usa el mismo patrón en `blocks`, `coins`, `operations` y el resto de `channel-product`.

`@UseEncryptionV2` del paquete `@gs/crypto` agrega internamente:

1. `KeysGuard`.
2. Metadatos de las clases de cifrado/descifrado.
3. `EncryptionInterceptorV2`.

El `KeysGuard` llama a `KeysService.getKeys(request)` antes de ejecutar el controlador.

### 2. El paquete que origina el detalle

En `node_modules/@gs/crypto/dist/services/keys/keys.service.js`, `KeysService` hace lo siguiente:

1. Lee de configuración `security.header`, `security.version`, `security.keyPath`, `security.url` y `security.prefix`.
2. Obtiene el ID desde `request.headers[SECURITY_HEADER_NAME]`.
3. Obtiene el token del proxy desde `request.headers[PROXY_HEADER_NAME]`.
4. Ejecuta un `GET` a:

```text
SECURITY_SERVICE_URL
  + SECURITY_PREFIX
  + SECURITY_SERVICE_VERSION
  + SECURITY_SERVICE_KEYS_PATH
  + "/"
  + <valor de SECURITY_HEADER_NAME>
```

5. Envía el token del proxy al servicio de seguridad.
6. Si la llamada HTTP falla, convierte cualquier error de Axios/HTTP en:

```ts
new UnauthorizedCustomException('Ocurrió un error al consultar las llaves.')
```

Ese es el origen exacto del texto que aparece en `detalle`.

Si el encabezado de seguridad no existe, el mismo servicio usa otro detalle:

```text
El x-id-acceso está expirado o no es válido, favor de solicitar uno nuevo
```

Así que el texto de la captura indica específicamente que el valor sí llegó a esa lógica, pero la consulta de llaves falló; no permite distinguir por sí solo entre un `401/4xx/5xx` del servicio de seguridad, timeout, DNS, conexión rechazada o un error de red.

### 3. Cómo se transforma en el JSON mostrado

La aplicación registra `HttpExceptionFilter` de forma global en [main.ts](../src/main.ts:27).

En [http-exception.filter.ts](../src/common/http-exception.filter.ts:13):

- toma el status de la excepción (`401`);
- extrae `exception.details`, que contiene el detalle original;
- sustituye el mensaje de la excepción por el mensaje común de 401:

```text
No estás autorizado, favor de validar
```

Después llama a [corporate-error.ts](../src/common/corporate-error.ts), que:

- fija HTTP `401`;
- genera un folio nuevo con `new Types.ObjectId()`;
- usa el prefijo fijo `Portal-Divisas-Configuraciones-Catalogos`;
- forma `401.Portal-Divisas-Configuraciones-Catalogos.401401`;
- agrega `x-codigo`, `x-mensaje`, `x-folio`, `x-info` y `x-detalle`;
- devuelve el mismo contrato en el body JSON.

El punto es importante: el `mensaje` visible no es el texto lanzado por `KeysService`; el texto de `KeysService` queda en `detalle`.
Si la dependencia deja escapar una excepción no tipada durante esta frontera,
`CorporateKeysGuard` la normaliza al mismo `401` y al detalle público de
consulta de llaves, sin publicar la causa interna.

## Configuración necesaria

El repositorio carga `.env` mediante `dotenv`, valida variables con `envalid` y mantiene la configuración en [configuration.ts](../src/config/configuration.ts:1). Las variables relevantes son:

| Variable | Uso |
| --- | --- |
| `PROXY_HEADER_NAME` | Nombre del encabezado que lleva el JWT del proxy. |
| `PROXY_SECRET_KEY` | Llave pública para validar el JWT mediante `ProxyAuthGuard`. |
| `SECURITY_HEADER_NAME` | Nombre del encabezado del ID de acceso; normalmente `x-id-acceso`. |
| `SECURITY_SERVICE_URL` | URL base del servicio de seguridad. |
| `SECURITY_PREFIX` | Prefijo de la ruta de seguridad. |
| `SECURITY_SERVICE_VERSION` | Versión de la ruta de seguridad. |
| `SECURITY_SERVICE_KEYS_PATH` | Segmento de la ruta que entrega las llaves. |
| `SECURITY_ENCRYPTION_SYMMETRIC_KEY` | Llave local para descifrar las llaves que entrega seguridad. |
| `SECURITY_ENCRYPTION_HMACKEY` | Llave HMAC para verificar integridad al descifrarlas. |
| `SECURITY_ENCRYPTION_TTL` | Variable requerida por el entorno del servicio. |

`validate-env.ts` exige estas variables al iniciar, pero que existan no significa que sean correctas ni que el servicio de seguridad sea alcanzable.

La composición de módulos está en [common.module.ts](../src/modules/common/common.module.ts:1): importa y exporta `ProxyModule` y `CryptoModule`. `CommonModule` se importa en `AppModule`.

## Condiciones para reproducir exactamente el comportamiento

### Caso de la captura: falla al consultar llaves

1. Levanta un microservicio NestJS con `@gs/crypto@0.1.1`, `@gs/proxy@0.1.1` y `@gs/errors@0.1.1`.
2. Registra `ProxyModule` y `CryptoModule`.
3. Configura `ConfigModule` con las variables anteriores.
4. Protege una ruta con `@UseGuards(ProxyAuthGuard)` y `@UseEncryptionV2(...)`.
5. Envía un JWT de proxy válido.
6. Envía un ID de acceso presente, pero configura `SECURITY_SERVICE_URL`, la ruta, el token del proxy o la conectividad de forma que el `GET` del servicio de seguridad falle.
7. Registra `HttpExceptionFilter` como filtro global.
8. Devuelve el resultado a través de `parseCorporateUnauthorizedError`.

El resultado esperado es:

```json
{
  "codigo": "401.Portal-Divisas-Configuraciones-Catalogos.401401",
  "mensaje": "No estás autorizado, favor de validar.",
  "folio": "<ObjectId generado en cada respuesta>",
  "info": "https://baz-developer.bancoazteca.com.mx/info#401.Portal-Divisas-Configuraciones-Catalogos.401401",
  "detalle": ["Ocurrió un error al consultar las llaves."]
}
```

El folio no es reproducible literalmente: cambia por solicitud. En headers se repiten los mismos valores bajo `x-codigo`, `x-mensaje`, `x-folio`, `x-info` y `x-detalle`.

### Diferenciar los otros 401

| Situación | Componente | Detalle esperado |
| --- | --- | --- |
| JWT del proxy ausente, inválido o no verificable | `ProxyAuthGuard` de `@gs/proxy` | `Hubo un error al autenticarse en el Proxy. Intente mas tarde` |
| ID de acceso ausente | `KeysService` de `@gs/crypto` | `El x-id-acceso está expirado o no es válido, favor de solicitar uno nuevo` |
| ID presente, consulta al servicio de seguridad falla | `KeysService` de `@gs/crypto` | `Ocurrió un error al consultar las llaves.` |
| Fallo al descifrar después de obtener las llaves | interceptor/servicio criptográfico | Puede producir un error distinto; no debe etiquetarse automáticamente como este caso sin comprobar la excepción real. |

En todos los 401 manejados por el filtro local, el campo `mensaje` puede ser el mismo. El campo `detalle` es el que permite identificar la causa de esta variante.

## Guía para implementarlo en otro microservicio

### Dependencias

Usa las versiones corporativas compatibles con el repositorio referencia:

```json
{
  "dependencies": {
    "@gs/crypto": "0.1.1",
    "@gs/errors": "0.1.1",
    "@gs/proxy": "0.1.1",
    "@nestjs/axios": "^4.0.0",
    "@nestjs/config": "^4.0.0"
  }
}
```

Instala desde el registro privado y conserva el lockfile:

```bash
pnpm install --frozen-lockfile
```

### Módulo transversal

```ts
import { CryptoModule } from '@gs/crypto';
import { ProxyModule } from '@gs/proxy';
import { Global, Module } from '@nestjs/common';

@Global()
@Module({
  imports: [ProxyModule, CryptoModule],
  exports: [ProxyModule, CryptoModule]
})
export class CommonModule {}
```

Registra `CommonModule` en el módulo raíz.

### Configuración

Carga `dotenv` antes de resolver la configuración y valida que todas las variables estén presentes. No pongas secretos en el código, fixtures, documentación ni repositorio.

```ts
ConfigModule.forRoot({
  isGlobal: true,
  cache: true,
  load: [configuration],
  validate: validateEnv
})
```

El objeto esperado por los paquetes debe contener, como mínimo:

```ts
{
  security: {
    header: process.env.SECURITY_HEADER_NAME,
    url: process.env.SECURITY_SERVICE_URL,
    prefix: process.env.SECURITY_PREFIX,
    version: process.env.SECURITY_SERVICE_VERSION,
    keyPath: process.env.SECURITY_SERVICE_KEYS_PATH,
    symmetricKey: process.env.SECURITY_ENCRYPTION_SYMMETRIC_KEY,
    encryptionHmacKey: process.env.SECURITY_ENCRYPTION_HMACKEY
  },
  proxy: {
    header: process.env.PROXY_HEADER_NAME,
    secret: process.env.PROXY_SECRET_KEY
  }
}
```

### Controlador

```ts
import { UseEncryptionV2 } from '@gs/crypto';
import { ProxyAuthGuard } from '@gs/proxy';
import { Body, Controller, Post, UseGuards } from '@nestjs/common';

@Controller({ path: 'catalogs', version: '1' })
export class CatalogController {
  @Post('search')
  @UseGuards(ProxyAuthGuard)
  @UseEncryptionV2(DecryptValues, EncryptValues)
  async search(@Body() input: SearchDto) {
    return this.useCase.execute(input);
  }
}
```

`UseEncryptionV2` es el punto que activa automáticamente la consulta de llaves. No basta con instalar `@gs/crypto`; la ruta debe usar el decorador o debe invocarse explícitamente `KeysService` mediante un diseño equivalente.

### Filtro y contrato de respuesta

Para reproducir el contrato exacto, registra un `APP_FILTER` que:

1. Reconozca `HttpCustomException`.
2. Use status `401`.
3. Publique `No estás autorizado, favor de validar` en `mensaje`.
4. Conserve `exception.details` en `detalle`.
5. Genere código con el prefijo del microservicio y el patrón `<status><status>`.
6. Genere un folio por solicitud.
7. Escriba el mismo contrato en body y headers.

No sustituyas el filtro por el filtro estándar de Nest si necesitas el JSON de la captura: el filtro estándar no genera por sí solo este código, folio, URL `info` ni los headers `x-*`.

## Cómo probarlo de forma segura

No uses producción ni credenciales reales. En una prueba E2E o de integración:

1. Arranca la aplicación con un `SECURITY_SERVICE_URL` local controlado.
2. Haz que el stub local responda `503`, `401` o cierre la conexión.
3. Envía un JWT de prueba válido y un `x-id-acceso` ficticio.
4. Llama una ruta con `@UseEncryptionV2`.
5. Verifica status `401`, el mensaje general, el detalle exacto, el patrón del código, la existencia del folio y los headers `x-*`.
6. Verifica que el controlador/caso de uso no sea invocado y que no haya escritura en la base de datos.

Ejemplo de aserciones:

```ts
expect(response.status).toBe(401);
expect(response.body).toMatchObject({
  codigo: '401.Portal-Divisas-Configuraciones-Catalogos.401401',
  mensaje: 'No estás autorizado, favor de validar.',
  detalle: ['Ocurrió un error al consultar las llaves.']
});
expect(response.body.folio).toEqual(expect.any(String));
expect(response.headers['x-folio']).toEqual(expect.any(String));
```

## Riesgos y notas de compatibilidad

- `@gs/crypto` convierte cualquier error de la llamada de llaves en 401, incluso si la causa real es disponibilidad o red. Para observabilidad, conserva el error original en logs internos y no lo expongas al cliente.
- `ProxyAuthGuard` usa el secreto configurado y en la versión observada verifica el JWT con `ignoreExpiration: true`; confirma esta política con seguridad antes de asumir que el `exp` del JWT se hace cumplir.
- `parseCorporateUnauthorizedError` usa `mongoose.Types.ObjectId` para generar el folio. El formato debe ser estable para los consumidores.
- Los YAML de `documents/` son contratos históricos/versionados. La fuente operativa debe ser el código y las variables desplegadas.
- La aplicación debe mantener HTTPS; el cifrado de campos y la autenticación no reemplazan TLS.

## Archivos y paquetes de referencia

- [package.json](../package.json) — versiones de `@gs/crypto`, `@gs/proxy`, `@gs/errors`.
- [get-configuration-channel-product.controller.ts](../src/modules/channel-product/presentation/controllers/get-configuration-channel-product.controller.ts:51) — aplicación de guards/decorador.
- [common.module.ts](../src/modules/common/common.module.ts:1) — registro de `ProxyModule` y `CryptoModule`.
- [app.module.ts](../src/app.module.ts:28) — configuración global y filtro APP.
- [validate-env.ts](../src/validate-env.ts:33) — variables obligatorias.
- [http-exception.filter.ts](../src/common/http-exception.filter.ts:13) — mapeo de la excepción a 401.
- [corporate-error.ts](../src/common/corporate-error.ts) — parser y sanitización del contrato 401.
- `node_modules/@gs/crypto/dist/services/keys/keys.service.js` — origen del detalle exacto en la versión instalada.
- `node_modules/@gs/crypto/dist/guards/keys.guard.js` — integración del guard.
- `node_modules/@gs/crypto/dist/decorators/use-encryption.decorator.js` — implementación de `UseEncryptionV2`.
