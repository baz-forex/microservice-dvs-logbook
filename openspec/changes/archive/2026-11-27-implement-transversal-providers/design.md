# Design

## Context

El servicio ya cuenta con `CommonModule`, middleware propio de correlación,
`HttpExceptionFilter`, un helper de respuestas Portal-Divisas, interceptores de
métricas y un interceptor de cifrado por operación. Los controladores de
catálogo actualmente construyen el envelope exitoso, por lo que registrar un
interceptor transversal sin refactorizarlos produciría respuestas anidadas.

La guía `docs/providers-transversales.md` y el microservicio
`microservice-tdm-superviser` definen el patrón de filtro global, dos
interceptores globales, correlación mediante `express-correlation-id` y cache
local con `node-cache`. Este servicio ya tiene `class-transformer`,
`@nestjs/config`, `rxjs` y `express-correlation-id`; únicamente requiere
incorporar `node-cache`.

## Goals / Non-Goals

**Goals:**

- Registrar filtro e interceptores mediante el contenedor de NestJS.
- Construir un único envelope exitoso para catálogos, health y status.
- Mantener códigos, mensajes, headers, detalles públicos, cifrado y estados de
  Portal-Divisas.
- Aplicar las opciones de serialización de la referencia sin exponer campos
  excluidos.
- Exponer un cache local reutilizable, con expiración y sin dependencia
  distribuida.
- Mantener el dominio libre de NestJS, Express, Mongoose y servicios
  transversales.

**Non-Goals:**

- No cambiar rutas, casing, métodos HTTP ni las 14 operaciones de catálogo.
- No cambiar la autorización del proxy ni el flujo de llaves y cifrado.
- No introducir Redis, `@nestjs/cache-manager` ni cache distribuido.
- No convertir health/status en readiness de MongoDB, DocumentDB o servicios
  externos.
- No modificar entidades, puertos, casos de uso o repositorios de catálogo.

## Decisions

### 1. Conservar la capa transversal existente y no copiar `src/shared`

Los providers se agregarán a la capa transversal ya existente en `src/common`,
con nombres y responsabilidades equivalentes a los del proyecto referencia.
Esto evita introducir aliases de paths y una segunda composición común, y
mantiene la estructura actual del repositorio.

**Alternativa considerada:** copiar literalmente `src/shared/app`,
`src/shared/classValidator` y `src/shared/filters`. Se descarta porque
duplicaría la convención transversal existente y no aporta comportamiento
adicional.

### 2. Usar providers globales para filtro e interceptores

`AppModule` registrará las definiciones globales de filtro e interceptores. El
filtro conservará la lógica actual de `HttpExceptionFilter`, incluyendo
`HttpCustomException`, `CatalogsError`, sanitización, headers corporativos y el
caso especial 401. Se retirará el registro manual equivalente en `main.ts` para
evitar dos filtros activos.

**Alternativa considerada:** mantener `app.useGlobalFilters(...)`. Se descarta
porque no permite la misma composición inyectable del patrón referencia y
duplicaría la responsabilidad de registro.

### 3. Hacer contract-aware el interceptor de éxito

El interceptor seguirá la semántica de referencia: obtiene el folio de la
correlación, agrega mensaje y agrega `resultado` cuando existe. Para
Portal-Divisas usará el helper de respuesta vigente o una adaptación equivalente
para conservar `codigo`, puntuación de mensajes, folio y reglas de resultado.
También evitará envolver nuevamente un envelope ya construido durante la
transición.

Los controladores dejarán de llamar directamente al helper de respuesta y
devolverán datos de negocio o `undefined`. Esto evita doble envelope y conserva
los códigos HTTP declarados, incluido el `201` de registro de divisa.

**Alternativa considerada:** aplicar literalmente el interceptor de referencia,
que solo devuelve `mensaje`, `folio` y `resultado`. Se descarta porque rompería
el contrato de éxito Portal-Divisas, que exige `codigo`.

### 4. Aplicar el envelope a health y status

El middleware de correlación se instalará antes de recibir solicitudes. El
interceptor global envolverá los resultados crudos del módulo de health:
`"Ok"` para health y `{}` para status. Estos endpoints continuarán sin guards de
catálogo y sin afirmaciones de readiness.

**Alternativa considerada:** excluir health y status del interceptor. Se
descarta porque la decisión confirmada requiere el comportamiento global de la
implementación referencia.

### 5. Configurar serialización desde `ConfigModule`

La configuración agrupada incluirá las opciones de referencia:
`excludePrefixes: ['_']`, `enableCircularCheck: true`,
`excludeExtraneousValues: true` y `exposeDefaultValues: true`. El interceptor
delegará a `ClassSerializerInterceptor` usando `ConfigService`, después de que
`ConfigModule` esté disponible globalmente.

Se auditarán los objetos de respuesta y DTOs usados por cifrado para asegurar
que `excludeExtraneousValues` no oculte campos legítimos; cualquier clase de
respuesta que lo requiera deberá declarar explícitamente sus propiedades
expuestas.

**Alternativa considerada:** usar `ClassSerializerInterceptor` directamente en
`main.ts`. Se descarta porque impediría la configuración inyectable y el
registro transversal definido por la referencia.

### 6. Proveer cache local desde la composición común

`CacheService` encapsulará `node-cache` con `stdTTL: 100` y `checkperiod: 120`,
y expondrá `set`, `get<T>` y `del`. El módulo común global lo registrará y
exportará para que los consumidores puedan inyectarlo sin crear instancias
duplicadas. No se conectará automáticamente con respuestas HTTP ni con
repositorios.

**Alternativa considerada:** registrar el servicio únicamente en `AppModule`,
como en la referencia. Se prefiere la composición común global del proyecto
actual porque hace efectiva la reutilización por módulos importados sin
duplicar el singleton.

### 7. Mantener correlación y observabilidad sin secretos

Se integrará `express-correlation-id` con el middleware actual de propagación
de `x-correlation-id` y `x-request-id`, garantizando que el folio publicado y
los campos de métricas sean correlacionables. No se registrarán tokens,
credenciales, llaves ni valores sensibles del cache.

## Risks / Trade-offs

- **[Cambiar el envelope global puede afectar consumidores de health/status]**
  → actualizar pruebas HTTP y documentar explícitamente `mensaje`, `folio` y
  `resultado`.
- **[Los controladores pueden conservar un wrapper manual]** → agregar pruebas
  que rechacen envelopes anidados y revisar los 14 endpoints.
- **[`excludeExtraneousValues` puede ocultar propiedades sin `@Expose`]** →
  probar respuestas serializadas y declarar exposiciones explícitas donde sea
  necesario.
- **[El orden de interceptores puede afectar cifrado y serialización]** →
  validar una operación cifrada de lectura y otra de escritura mediante pruebas
  HTTP.
- **[El cache local no se comparte entre réplicas]** → limitar su uso a datos
  temporales y mantener fuera de alcance cualquier garantía distribuida.
- **[La dependencia `node-cache` puede requerir actualización del lockfile]**
  → instalarla con el flujo obligatorio del repositorio y verificar
  `pnpm type-check` y build.

## Migration Plan

1. Agregar la dependencia y la configuración de serialización.
2. Incorporar providers y registrar la composición global.
3. Migrar el filtro y middleware de correlación sin cambiar el contrato de
   errores.
4. Refactorizar controladores para retornar datos sin envelope manual.
5. Actualizar pruebas unitarias, de composición y HTTP.
6. Ejecutar validaciones estáticas, arquitectura, suite, build y contrato
   Bruno cuando la colección externa esté disponible.

El rollback consiste en retirar el registro de los nuevos providers, restaurar
el wrapper manual de controladores y volver a habilitar el filtro manual,
manteniendo sin cambios los módulos de dominio y persistencia.

