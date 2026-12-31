# Integración corporativa local de Logbook

## Estado y alcance

Evidencia local del 2026-12-23 para
`adopt-corporate-library-integration`. Este reporte verifica la composición
instalada, contratos HTTP y seguridad de Logbook con fixtures sintéticos. No
certifica releases corporativos, credenciales reales, disponibilidad remota,
persistencia productiva ni paridad end-to-end con Java/Bruno.

Se conserva el diff previo de `src/main.ts`, incluido el middleware de
correlación, la redacción HTTP y la documentación Swagger. No se creó un módulo
local de Catálogos ni se invocó o modificó SUPERVISER.

## Versiones efectivas

| Componente | Declarada | Instalada/ejecutada | Evidencia |
| --- | --- | --- | --- |
| Node.js | `26.12.1` | `26.12.1` | `.nvmrc`, `package.json` |
| pnpm | `12.5.1` | `12.5.1` | `package.json` |
| NestJS core | `11.x` | `11.2.12` | `pnpm list --depth 0` |
| `@gs/auth`, `@gs/crypto`, `@gs/documentdb`, `@gs/errors`, `@gs/health`, `@gs/logger`, `@gs/proxy` | `0.1.1` | `0.1.1` | `pnpm list --depth 0` |
| `@gs/swagger` | `0.1.2` | `0.1.2` | `pnpm list --depth 0` |
| TypeScript | `^5.7.2` | `5.9.3` | `pnpm list --depth 0` |
| Vitest | `^3.2.4` | `3.2.7` | `pnpm list --depth 0` |

Las versiones resueltas no se interpretan como certificación de una release
corporativa; sólo describen la instalación local observada.

## Composición, APIs y wrappers

## Cifrado funcional de Logbook

La integración efectiva usa `UseLogbookEncryption` en los ocho handlers. El
decorador compone `KeysGuard`, metadata request/response e
`LogbookEncryptionInterceptor`, que delega las primitivas a
`EncryptionInterceptorV2`. Los requests funcionales declaran `AES_GCM` y los
responses funcionales declaran `RSA_OAEP`; no se implementan primitivas
criptográficas locales.

El adaptador delega con el `ExecutionContext` y el handler originales, por lo
que `decryptionClass` y `encryptionClass` provienen de `UseLogbookEncryption`.
No usa `metadataHandler`, una lista fija de campos ni heurística para incluir el
envelope. Las clases explícitas y su matriz son:

| Operación | Request (`AES_GCM`) | Response (`RSA_OAEP`) |
| --- | --- | --- |
| Consulta legacy | `idModulo`, `fechaInicio`, `fechaFin`, `idUsuario` | `resultado` y documentos anidados |
| Registro interno | `datosAnteriores`, `datosActuales` | `resultado` y documentos anidados |
| Coordinación | `datosAnteriores`, `datosActuales`, `datosVerificados` | `resultado` y documentos anidados |

`codigo`, `mensaje`, `folio`, `info`, `detalle`, el status HTTP y
`x-id-correlacion` quedan fuera de la metadata. La adaptación local se limita a
normalizar tipos JSON, recorrer documentos/arreglos y conservar envelopes
legacy; la adquisición de llaves y las primitivas siguen en
`EncryptionInterceptorV2`.

La frontera protege únicamente los datos funcionales y deja legibles el
envelope (`mensaje`, `folio`, `codigo`, `info`, `detalle`), status y
`x-id-correlacion`. `datosAnteriores`, `datosActuales`, `datosVerificados` y
resultados anidados se recorren recursivamente. Una falla de transformación
rechaza la operación sin ejecutar el caso de uso o publicar datos claros.

La evidencia sintética está en
`tests/logbook-encryption.test.ts` y
`tests/fixtures/logbook-encryption.json`. Los dobles no contienen secretos y
no certifican llaves corporativas, proxy, SUPERVISER ni Mongo productivo.
`pnpm test`, `pnpm type-check`, `pnpm build` y `pnpm architecture` son
reproducibles con `NODE_ENV=test`, `USE_IN_MEMORY=true` y
`AWS_LOG_ENABLED=false`; las suites Mongo permanecen opt-in.

La reversión consiste en restaurar los ocho usos de
`UseEncryptionV2(null, null)`, retirar los tres archivos custom y sus
regresiones, y repetir las suites de contrato. No requiere migración ni
escritura de documentos persistidos.

`CommonModule` importa y exporta `CryptoModule`, `HealthModule`, `ProxyModule`
y `HttpModule`. `LogbookModule` consume esos puertos mediante sus adaptadores,
sin exponer infraestructura al dominio. `AppModule` registra los filtros,
interceptores, logger y configuración globales; `createAppModule` agrega
overrides sólo para pruebas.

| Integración | API/componente observado | Decisión |
| --- | --- | --- |
| Autenticación | `ProxyAuthGuard` de `@gs/proxy` | Se conserva en el límite HTTP; no se reemplaza por un guard local. |
| Acceso/cifrado | `UseEncryptionV2`, `KeysGuard`, `KeysService` de `@gs/crypto` | Se conserva la integración corporativa; los dobles sólo se inyectan en pruebas. |
| Health | `HealthModule` de `@gs/health` | Health básico se mantiene separado de Mongo, DocumentDB y servicios externos. |
| Logging | `MonitoringModule` y logger de `@gs/logger` | Se carga condicionalmente con `AWS_LOG_ENABLED`; `RedactingLogger` y `createLoggerHttpConfig` permanecen como wrappers locales de redacción y contrato. |
| Persistencia | `@gs/documentdb`, MongoDB y repositorios de Logbook | Los mappers y puertos se conservan para separar documentos de dominio. |

Los wrappers locales no duplican autorización ni cifrado: adaptan logging,
envelopes, excepciones, persistencia y configuración al contrato
`Portal-Divisas-Configuraciones-Bitacora`. Eliminarlos por uniformidad rompería
la frontera DDD o la semántica de auditoría.

## Configuración comprobada

Las pruebas usan `NODE_ENV=test`, repositorios en memoria, consumidores
sintéticos y material efímero. `tests/compatibility.test.ts` fuerza
`MICROSERVICE_PREFIX=''` y `MICROSERVICE_VERSION=1` para que los fixtures
`/v1/...` no dependan del `.env` personal; restaura el entorno al finalizar.

Estados comprobados:

- configuración válida en `tests/config.test.ts` y `tests/validate-env.test.ts`;
- coordinación deshabilitada → `503`;
- coordinación habilitada en test con reserva expirada → `410`;
- health básico mediante la composición real y `tests/smoke.test.ts`;
- persistencia controlada en memoria mediante las suites de persistencia;
- Mongo local no fue requerido ni escrito: las dos suites Mongo quedaron
  omitidas por su opt-in (`LOGBOOK_MONGO_TEST_RUN`).

Health básico sólo expresa vida del proceso. No se reporta como disponibilidad
de Mongo, DocumentDB, llaves, proxy o monitoreo remoto.

## Regresiones y resultados

| Comando | Resultado | Evidencia |
| --- | --- | --- |
| `pnpm exec vitest run tests/compatibility.test.ts` | 11/11 aprobadas | Fixtures de éxito, rechazo, validación, inexistencia, conflicto, 503, 410, 500, versión y divergencia |
| `pnpm test` | 143 aprobadas, 2 omitidas | Suites locales; Mongo opt-in, no cuentan como aprobadas |
| `pnpm build` | código 0 | Imports y composición compilados |
| `pnpm type-check` | código 0 | TypeScript |
| `pnpm architecture` | código 0 | Fronteras DDD sin violaciones |
| `pnpm lint` | código 0 | Alias local de `tsc --noEmit` |
| `git diff --check` | código 0 | Revisión de formato del diff |
| `pnpm smoke` | disponible | `scripts/smoke.js`, requiere un proceso escuchando en `PORT` y `/health` |

Las regresiones de HTTP verifican autorización antes del caso de uso, envelopes,
status, versionado URI, validación, serialización, correlación, redacción y
ausencia de headers legacy. La prueba de divergencia reporta
`subject=logbook` y el campo divergente.

Los escenarios de compatibilidad inyectan dobles de `ProxyAuthGuard`,
`KeysService` y, para el error interno, del resolvedor de identidad. Las rutas,
pipes, filtros, interceptores, cifrado configurado y mappers pertenecen al
runtime real; los dobles no acreditan credenciales reales, llaves remotas ni
Mongo.

## Smoke local

Con el servicio compilado y configurado para memoria:

```bash
NODE_ENV=test \
USE_IN_MEMORY=true \
MICROSERVICE_PORT=3000 \
AWS_LOG_ENABLED=false \
pnpm start
```

En otra terminal:

```bash
PORT=3000 \
SMOKE_PATH=/portal-divisas/configuraciones/bitacora/v1/health \
pnpm smoke
```

El smoke sólo solicita el path configurado; no escribe datos y no valida
readiness de dependencias. El valor predeterminado es `/health` para servicios
sin prefijo. Para Logbook usa `SMOKE_PATH` con el prefijo y versión efectivos.

## Contrato, paridad y límites

Las operaciones legacy mantienen el contrato Java/Bruno documentado en
[`docs/contract/logbook-inventory.md`](../contract/logbook-inventory.md).
La API nueva de coordinación se compara contra OpenSpec, OpenAPI, runtime y
fixtures locales; no se exige una paridad Java/Bruno que no existe.

No se ejecutaron SUPERVISER, gateway E2E, paridad remota Java/Nest ni pruebas
Mongo. La suite no atribuye persistencia productiva, conectividad remota,
disponibilidad de health externo o seguridad de credenciales a los resultados.
Los logs de las pruebas sólo usan identificadores sintéticos de correlación y
metadata operativa; no se registran secretos, tokens, headers reales ni PII.

## Reversión

Para revertir únicamente esta adopción:

1. revertir `scripts/smoke.js`, este documento, el enlace en README y el ajuste
   de aislamiento de `tests/compatibility.test.ts`;
2. retirar la marca correspondiente de `openspec/changes/.../tasks.md`;
3. repetir `pnpm type-check`, `pnpm architecture` y `pnpm test`;
4. conservar el cambio previo de `src/main.ts`, los contratos de auditoría y
   cualquier trabajo de `add-transactional-audit-coordination`.

No revertir datos, lockfiles ni configuración compartida como parte de esta
reversión.
