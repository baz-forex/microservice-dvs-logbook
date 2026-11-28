# Design

## Context

El controlador de catálogos aplica `CorporateProxyGuard` a nivel de controlador y `UseCatalogEncryption` a nivel de ruta. Este decorador agrega `KeysGuard` de `@gs/crypto`, por lo que la autenticación del JWT y la obtención de llaves son dos pasos HTTP consecutivos antes del controlador.

Actualmente el guard local valida la presencia del identificador de acceso y puede producir un `403` antes de que `KeysGuard` procese la solicitud. Además, `HttpExceptionFilter` reutiliza el parser general de `Portal-Divisas`, que usa `detalles`, un código distinto y un folio UUID. La referencia usa un parser específico con `Types.ObjectId`, `detalle` y el prefijo `Portal-Divisas-Configuraciones-Catalogos`. La frontera local usa `CorporateKeysGuard`, un adaptador explícito de `KeysGuard`, y normaliza excepciones no tipadas o material incompleto de llaves al detalle público de consulta.

## Goals / Non-Goals

**Goals:**

- Preservar los detalles públicos originales de `@gs/proxy`, `@gs/crypto` y `@gs/errors`.
- Emitir el envelope corporativo exacto para los `401` producidos antes del controlador.
- Mantener `x-codigo`, `x-mensaje`, `x-folio`, `x-info` y `x-detalle` alineados con el body.
- Permitir que `KeysGuard` distinga entre acceso ausente/no válido y falla de consulta remota.
- Mantener el flujo `presentation -> application -> domain <- infrastructure` sin llevar dependencias corporativas al dominio.
- Conservar el parser y envelope vigente para éxito, validación y errores de negocio.

**Non-Goals:**

- No cambiar las versiones de `@gs/crypto`, `@gs/proxy` o `@gs/errors`.
- No cambiar rutas, casos de uso, repositorios, cifrado de datos exitoso ni esquemas de persistencia.
- No convertir errores del interceptor de cifrado posteriores al retorno exitoso de `KeysGuard` en el detalle de consulta de llaves.
- No exponer causas de red, tokens, llaves, headers sensibles ni respuestas internas del servicio de seguridad.

## Decisions

### Mantener `CorporateProxyGuard` como adaptador, sin duplicar la decisión de `KeysGuard`

`CorporateProxyGuard` conservará su punto de integración en el controlador y seguirá delegando la autenticación del JWT en `ProxyAuthGuard`. En el flujo productivo no rechazará por sí mismo la ausencia o invalidez del identificador de acceso; esa responsabilidad permanecerá en `KeysGuard`/`KeysService`, que ya emiten los detalles corporativos requeridos.

Esto mantiene la compatibilidad de composición del módulo sin ocultar los mensajes de los paquetes. La alternativa de sustituir el guard por `ProxyGuard` se descarta porque cambia el mecanismo de obtención del token y no corresponde al flujo de referencia.

### Normalizar fallas no tipadas en la frontera de `KeysGuard`

`CorporateKeysGuard` extiende la implementación de `@gs/crypto` y conserva los
`HttpCustomException` que ya contienen un detalle público. Si la dependencia
deja escapar una excepción no tipada durante la obtención/procesamiento de
llaves, el adaptador la convierte en `UnauthorizedCustomException` con el
detalle fijo `Ocurrió un error al consultar las llaves.`. La causa original no
se publica ni se copia al envelope.

### Separar el parser corporativo del parser de Portal-Divisas

El filtro distinguirá los `HttpCustomException` con status `401` originados en la frontera corporativa y los enviará a un parser específico. Ese parser:

- usará HTTP `401`;
- generará `new Types.ObjectId()` para cada folio;
- usará `Portal-Divisas-Configuraciones-Catalogos`;
- formará `401.Portal-Divisas-Configuraciones-Catalogos.401401`;
- construirá `https://baz-developer.bancoazteca.com.mx/info#401.Portal-Divisas-Configuraciones-Catalogos.401401`;
- conservará `exception.details` en `detalle`;
- publicará los cinco headers `x-*` y `x-detalle`.

Se conservará la semántica del parser de referencia: el body publicará `No estás autorizado, favor de validar.` y el header `x-mensaje` usará el mismo mensaje. No se reutilizará `response()` porque su contrato plural `detalles` y su prefijo general no corresponden a este caso.

### Conservar detalles seguros sin publicar causas internas

El filtro conservará únicamente detalles string públicos y acotados. No registrará ni copiará valores de token, llaves, autorización, cookies, respuestas completas del servicio remoto o errores de red. El detalle fijo de `KeysService` y el detalle público de `ProxyAuthGuard` sí se conservarán porque forman parte del contrato observable aprobado.

### Probar por frontera, no desde el dominio

Las pruebas se ubicarán en la frontera HTTP y de adaptadores:

- pruebas unitarias del parser/filtro con excepciones corporativas sintéticas;
- pruebas de integración con un stub local del servicio de llaves que responda `401`, `503` o cierre la conexión;
- pruebas del guard que confirmen que la operación no se invoca;
- pruebas de regresión para éxito, validación y errores de negocio.

No se agregarán dependencias corporativas, guards ni tipos HTTP a `domain` o `application`.

## Risks / Trade-offs

- **[Cambio de contrato para 401 corporativos]** -> Versionar y probar explícitamente el envelope `Portal-Divisas-Configuraciones-Catalogos`; mantener sin cambios los contratos no corporativos.
- **[El paquete convierte fallas de red en 401]** -> Conservar el detalle público fijo del paquete y dejar la causa técnica únicamente para observabilidad interna segura.
- **[El modo de prueba usa llaves sintéticas]** -> Separar pruebas sintéticas de las pruebas del flujo corporativo y no asumir que el bypass local representa la validación real del JWT.
- **[Orden de guards]** -> Verificar que el guard de controlador se ejecute antes de `KeysGuard` de ruta y que ninguna capa capture o reemplace la excepción antes del filtro global.
- **[Folio diferente al UUID actual]** -> Cubrir formato y unicidad del `ObjectId` sin fijar un valor literal en fixtures.
- **[Código del paquete registra datos sensibles]** -> No agregar logs locales; revisar la configuración/versionamiento corporativo del paquete antes de producción y escalar cualquier logging sensible al propietario de `@gs/crypto`.

## Migration Plan

1. Implementar el parser de errores corporativos y el reconocimiento específico de `401`.
2. Ajustar `CorporateProxyGuard` para no bloquear el procesamiento de acceso que corresponde a `KeysGuard`.
3. Agregar pruebas de mensajes originales, envelope, headers, ausencia de invocación y regresión.
4. Ejecutar `pnpm type-check`, `pnpm lint`, `pnpm architecture`, las pruebas focalizadas y la suite completa.
5. Validar en un entorno controlado con un stub de llaves, sin credenciales reales.
6. Desplegar primero detrás del gateway y comprobar el contrato Bruno/paridad.

El rollback consiste en restaurar el filtro/parser y la validación previa del guard actuales. No requiere migración ni rollback de datos.
