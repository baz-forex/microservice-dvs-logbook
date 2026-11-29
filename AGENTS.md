# Instrucciones para agentes

> **Reglas críticas**
>
> - No expongas ni registres tokens, credenciales, llaves privadas, PII o headers reales.
> - Antes de editar código, declara el plan, archivos afectados, dependencias y pruebas requeridas.
> - Conserva el contrato `Portal-Divisas`; compara cambios contra Java/Bruno, no contra los defaults de Nest.
> - Usa nombres de código en **inglés** y conversa con el usuario en **español de México**.

## 1. Mapa rápido

| Tema                     | Fuente / regla                                                                                                                                    |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Entrada de la aplicación | `src/main.ts`                                                                                                                                     |
| Módulo principal         | `src/app.module.ts`                                                                                                                               |
| Catálogos legacy         | `src/modules/catalogs/`                                                                                                                           |
| Bitácora                 | `src/modules/logbook/`                                                                                                                            |
| Contrato de bitácora     | `docs/contract/logbook-inventory.md`                                                                                                              |
| Seguridad de bitácora    | `docs/security/logbook-security-matrix.md`                                                                                                        |
| Arquitectura             | `docs/architecture.md`                                                                                                                            |
| Configuración local      | `.env.example` → `.env`                                                                                                                           |
| OpenSpec                 | `openspec/config.yaml`                                                                                                                            |
| Skills del proyecto      | `.agents/skills/`                                                                                                                                 |
| Node                     | `v26.12.1`, fijado en `package.json`, `.nvmrc`, `.node-version` y `pnpm-workspace.yaml`                                                           |
| pnpm                     | `12.5.1`, declarado en `package.json`                                                                                                             |
| NestJS                   | `v11.x` para el núcleo y CLI (`@nestjs/common`, `@nestjs/core`, `@nestjs/platform-express`, `@nestjs/mongoose`, `@nestjs/swagger`, `@nestjs/cli`) |

Este repositorio contiene un único paquete NestJS v11.x; no es un monorepo. Usa
**DDD estricto** y arquitectura hexagonal. Los módulos `catalogs` y `logbook`
son bounded contexts separados; la arquitectura de cada módulo separa:

```text
presentation -> application -> domain <- infrastructure
```

La dirección de dependencias siempre apunta hacia el dominio:

| Capa             | Responsabilidad                                              | Puede depender de                               |
| ---------------- | ------------------------------------------------------------ | ----------------------------------------------- |
| `presentation`   | HTTP, DTOs, headers, serialización y mapeo de entrada/salida | `application`, contratos de presentación        |
| `application`    | Casos de uso, coordinación y transacciones del caso de uso   | `domain` y puertos                              |
| `domain`         | Entidades, reglas, invariantes, modelos y puertos            | Solo TypeScript/base del lenguaje               |
| `infrastructure` | MongoDB/DocumentDB, proxy, adaptadores externos y mappers    | `application`/`domain` para implementar puertos |

Reglas de DDD estricto:

- El dominio no importa NestJS, Express, MongoDB, Mongoose, HTTP, seguridad ni paquetes de infraestructura.
- Los controladores no contienen reglas de negocio ni acceden directamente a repositorios; delegan en casos de uso.
- Los casos de uso dependen de puertos/interfaces, nunca de implementaciones concretas.
- La infraestructura implementa puertos y no debe filtrarse hacia el dominio.
- Los DTOs y documentos de base de datos no deben convertirse en modelos de dominio compartidos; usa mappers explícitos.
- Los cambios nuevos deben mantener la separación de bounded context de `logbook` y evitar reutilizar modelos de otros contextos.
- `logbook` no puede importar modelos, repositorios, guards, controladores, providers
  ni tokens internos de `catalogs`.
- `catalogs` permanece intacto durante la migración inicial de `logbook`; su retiro
  requiere cutover estable, rollback probado y aprobación explícita.

`pnpm architecture` valida la restricción de dependencias del dominio de `logbook`.

## 2. Configuración y ejecución

### Modos de persistencia

| Condición                    | Repositorio utilizado | Configuración requerida    |
| ---------------------------- | --------------------- | -------------------------- |
| `NODE_ENV=test`              | Memoria               | Solo `MICROSERVICE_PORT`   |
| `USE_IN_MEMORY=true`         | Memoria               | Solo `MICROSERVICE_PORT`   |
| `DATABASE_ENGINE=mongodb`    | MongoDB               | `MONGO_URI`, `CATALOGS_DB`, `LOGBOOK_DB`, `LOGBOOK_COLLECTION` y `LOGBOOK_ALLOWED_CONSUMERS` |
| `DATABASE_ENGINE=documentdb` | DocumentDB            | `DOCUMENT_DB_*`, `LOGBOOK_DB`, `LOGBOOK_COLLECTION` y `LOGBOOK_ALLOWED_CONSUMERS`              |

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

## 3. Comandos

| Comando                                   | Uso                        | Nota importante                                                                              |
| ----------------------------------------- | -------------------------- | -------------------------------------------------------------------------------------------- |
| `pnpm lint`                               | Validación TypeScript      | Ejecuta `tsc --noEmit`; no es un linter de estilo                                            |
| `pnpm type-check`                         | Validación TypeScript      | Ejecuta la misma comprobación del compilador                                                 |
| `pnpm architecture`                       | Regla de arquitectura      | Revisa que el dominio de `logbook` no dependa de infraestructura                              |
| `pnpm test`                               | Suite Vitest completa      | Detecta `tests/**/*.test.ts`                                                                 |
| `pnpm exec vitest run tests/http.test.ts` | Una prueba específica      | Sustituye la ruta según sea necesario                                                        |
| `pnpm build`                              | Compilación de `src`       | Elimina y vuelve a crear `dist`                                                              |
| `pnpm start`                              | Ejecutar compilación       | Requiere haber ejecutado `pnpm build`                                                        |
| `pnpm start:dev`                          | Nest en modo watch         | Usa la configuración local                                                                   |
| `pnpm test:e2e`                           | Pruebas detrás del gateway | Comprueba routing, headers y formato básico; se omite sin `GATEWAY_BASE_URL`                 |
| `pnpm test:contract`                      | Contrato Bruno             | Comprueba las 14 operaciones legacy de `catalogs`; compila `dist-tools` y requiere la colección hermana |
| `pnpm test:parity`                        | Comparación Java/Nest      | Compara la misma ruta contra ambos servicios; requiere `JAVA_BASE_URL` y `NEST_BASE_URL`     |
| `pnpm smoke`                              | Smoke de health            | Usa `PORT` (default `3000`) y `/health` sin prefijo                                          |

Verificación local recomendada:

```bash
pnpm lint && pnpm architecture && pnpm test
```

### Pruebas con dependencias externas

Estas pruebas son opcionales para el desarrollo local y requieren recursos que no arrancan dentro de este repositorio:

| Prueba           | Para qué sirve                                                                                                                            | Requisito                                                                                                                                         |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Contrato Bruno   | Verifica que la colección conserve las 14 operaciones de catálogo esperadas                                                               | Colección Bruno fuera del repositorio, accesible mediante una ruta relativa al workspace (por ejemplo, `../coleccion-bruno-apd/LEGACY/CATALOGOS`) |
| E2E gateway      | Comprueba que el gateway enrute una solicitud de catálogo y conserve headers, formato y status básicos; no sustituye pruebas de seguridad | `GATEWAY_BASE_URL`                                                                                                                                |
| Parity Java/Nest | Compara una misma ruta y respuesta contra el API Java legacy y NestJS                                                                     | `JAVA_BASE_URL`, `NEST_BASE_URL`; `PARITY_ROUTE` es opcional                                                                                      |

No asumas una ruta absoluta para la colección Bruno: cada desarrollador puede organizar sus repositorios de forma distinta. Si el harness no encuentra la colección en la ruta relativa esperada, ajusta su configuración o ruta local antes de ejecutar el contrato.

> `pnpm smoke` no lee `MICROSERVICE_PORT`, `MICROSERVICE_PREFIX` ni `MICROSERVICE_VERSION`. Úsalo solo con un servidor compatible con `PORT` y `/health`.

## 4. Contrato HTTP y seguridad

### Reglas de contrato de catálogos

| Regla         | Debe conservarse                                 |
| ------------- | ------------------------------------------------ |
| Operaciones   | Las 14 operaciones legacy de catálogo            |
| Casing        | Mayúsculas/minúsculas de las rutas legacy        |
| Respuestas    | `codigo`, `mensaje`, `folio`, `info`, `detalles` |
| Identificador | Códigos `Portal-Divisas`                         |
| Exclusiones   | No registrar rutas TEF                           |

Rutas de escritura relevantes:

| Contexto          | Operación          | Método y ruta                           | Efecto                       |
| ----------------- | ------------------ | --------------------------------------- | ---------------------------- |
| `catalogs` legacy | Registrar divisa  | `POST /api/catalogos/divisas/registrar` | Crea la divisa y sus límites |
| `catalogs` legacy | Actualizar divisa | `PUT /api/catalogos/divisas`            | Solo cambia `activo`         |

Las divisas nuevas y sus límites generados comienzan inactivos, igual que en Java legacy.

### Contrato HTTP de `logbook`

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

### Headers y responsabilidades

| Header / componente          | Responsabilidad                                   |
| ---------------------------- | ------------------------------------------------- |
| `token` — configurable       | Token del proxy                                   |
| `x-id-acceso` — configurable | Identificador de acceso                           |
| `CorporateProxyGuard`        | Protege los handlers de `CatalogsController`      |
| `AuditConsumerGuard`         | Protege todos los handlers de `LogbookController`; delega autenticación proxy y allowlist |
| Cifrado corporativo          | Es independiente de autenticación/autorización    |
| Correlation/request ID       | Diagnóstico y trazabilidad                        |

No registres valores de tokens ni headers. Redacta credenciales y PII en logs,
métricas, trazas y fixtures. Conserva únicamente metadatos correlacionables
como `traceId`, `requestId`, operación, estado y latencia.

## 5. Spec Driven Development

### Instalación e integración

| Elemento            | Regla                                                                                                       |
| ------------------- | ----------------------------------------------------------------------------------------------------------- |
| OpenSpec            | `2.1.1`, instalado globalmente con `npm install -g @fission-ai/openspec@latest`                             |
| Dependencia local   | OpenSpec no es dependencia Maven ni npm del proyecto                                                        |
| Configuración       | `openspec/config.yaml`                                                                                      |
| Skills              | `.agents/skills/`                                                                                           |
| MCP `context7`      | Consulta documentación técnica actualizada de frameworks, bibliotecas y tecnologías                         |
| MCP `mongodb-local` | Conéctate a MongoDB local para revisar, analizar, leer o escribir información relacionada con este proyecto |

Usa los MCPs explícitamente según la necesidad:

- **`context7`**: consulta documentación técnica actualizada cuando necesites verificar el uso de un framework, biblioteca, SDK o tecnología.
- **`mongodb-local`**: conéctate a la base de datos MongoDB local para revisar, analizar, leer o escribir información relacionada con el servicio. Antes de escribir, confirma que el cambio esté dentro del alcance solicitado y evita modificar datos fuera de la operación analizada.

OpenSpec usa skills. Los workflows se invocan por su skill ID:

```text
@openspec-explore
@openspec-propose
@openspec-new-change
@openspec-apply-change
@openspec-verify-change
```

Workflows disponibles:

```text
propose · explore · new · continue · apply · update · ff
sync · archive · bulk-archive · verify · onboard
```

### Reglas por fase

| Fase            | Permitido                                                               | Restricción                                                                                           |
| --------------- | ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Explore / Plan  | Inspección, inventarios y hallazgos                                     | No modificar archivos ni producción; incluir security AS-IS                                           |
| Propose / Plan  | Proposal, specs, design, tasks, ADR candidatos y criterios verificables | Incluir security TO-BE y paridad                                                                      |
| Apply / Build   | Ejecutar cambios autorizados en `tasks`                                 | En la primera iteración de assessment: solo documentación, sin código ni cambios de seguridad runtime |
| Archive / Build | Cerrar especificaciones aprobadas y reconciliadas                       | No archivar hipótesis como decisiones firmes                                                          |

Antes de usar un comando o skill:

1. Detecta que esté instalado.
2. Carga la skill correspondiente.
3. No afirmes haber aplicado una skill si no la cargaste.

Para cada cambio registra:

- fuentes de evidencia;
- riesgos y gaps;
- aprobaciones pendientes;
- criterios de rollback;
- telemetría correlacionable (`traceId`/`requestId`), métricas y logs estructurados.

Comandos útiles:

```bash
openspec list --json
openspec status --change "<change-name>"
openspec validate "<change-name>" --type change --strict
```

## 6. Reglas de código y artefactos

- Sigue la filosofía y buenas prácticas de **Clean Code**.
- Usa nombres de clases, métodos, funciones y variables en inglés.
- Si un componente existente no cumple esta regla, actualízalo conforme al alcance del cambio.
- No edites manualmente `dist/` ni `dist-tools/`; son salidas generadas.
- Antes de cambiar validación o errores, revisa fixtures Java/Bruno y conserva el envelope de `Portal-Divisas`.
- No hagas dual-write, backfill, cambios de esquema, índices, validadores o
  cutover durante el assessment sin aprobación explícita.
- No retires `src/modules/catalogs/` mientras existan consumidores o referencias
  activas; verifica primero los gates de migración definidos en OpenSpec.
