# Instrucciones para agentes

> **Reglas críticas**
>
> - No expongas ni registres tokens, credenciales, llaves privadas, PII o headers reales.
> - Antes de editar código, declara el plan, archivos afectados, dependencias y pruebas requeridas.
> - Conserva el contrato `Portal-Divisas` de las operaciones legacy que existen en Java: compara esos cambios contra Java/Bruno, no contra los defaults de Nest. La coordinación de auditoría es una API nueva que no existe en Java legacy; su contrato puede evolucionar según el OpenSpec aprobado y no debe bloquearse por una paridad Java/Bruno inexistente.
> - Usa nombres de código en **inglés** y conversa con el usuario en **español de México**.

## 1. Mapa rápido

| Tema                     | Fuente / regla                                                                                                                                    |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Entrada de la aplicación | `src/main.ts`                                                                                                                                     |
| Módulo principal         | `src/app.module.ts`                                                                                                                               |
| Servicio de Catálogos    | Servicio Java externo; no forma parte de este microservicio                                                                                       |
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

Este repositorio contiene un único paquete NestJS v11.x; no es un monorepo. Su
único módulo funcional es `logbook`; Catálogos pertenece a un servicio externo
y no debe crearse ni incorporarse como módulo local. Logbook usa **DDD estricto**
y arquitectura hexagonal, que separa:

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
- Los cambios nuevos deben mantener el bounded context de `logbook` y evitar reutilizar modelos de otros contextos.
- No crear un módulo local `catalogs` ni importar código, modelos, repositorios,
  guards, controladores, providers o tokens del servicio externo de Catálogos.
- Las referencias a rutas, payloads o fixtures de Catálogos describen únicamente
  el contrato legacy Java/Bruno y no implican que Catálogos pertenezca a este
  microservicio.

`pnpm architecture` valida la restricción de dependencias del dominio de `logbook`.

## 2. Configuración y ejecución

### Modos de persistencia

| Condición                    | Repositorio utilizado | Configuración requerida    |
| ---------------------------- | --------------------- | -------------------------- |
| `NODE_ENV=test`              | Memoria               | Solo `MICROSERVICE_PORT`   |
| `USE_IN_MEMORY=true`         | Memoria               | Solo `MICROSERVICE_PORT`   |
| `DATABASE_ENGINE=mongodb`    | MongoDB               | `MONGO_URI`, `LOGBOOK_DB`, `LOGBOOK_COLLECTION` y `LOGBOOK_ALLOWED_CONSUMERS` |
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
| `pnpm test:parity:logbook`                | Comparación Java/Nest      | Compara una ruta de Bitácora; requiere las URLs configuradas por el script    |
| `pnpm smoke`                              | Smoke de health            | Usa `PORT` (default `3000`) y `/health` sin prefijo                                          |

Verificación local recomendada:

```bash
pnpm lint && pnpm architecture && pnpm test
```

### Pruebas con dependencias externas

Estas pruebas son opcionales para el desarrollo local y requieren recursos que no arrancan dentro de este repositorio:

| Prueba           | Para qué sirve                                                                                                                            | Requisito                                                                                                                                         |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Contrato Bruno   | Referencia manual al contrato externo de las 14 operaciones legacy de Catálogos; no es una prueba de este paquete                         | Colección Java/Bruno externa, por ejemplo `../coleccion-bruno-apd/LEGACY/CATALOGOS`                                                               |
| E2E gateway      | Verificación externa de routing; no prueba un módulo local de Catálogos ni sustituye pruebas de seguridad                                  | `GATEWAY_BASE_URL`                                                                                                                                |
| Parity Java/Nest | Compara una misma ruta y respuesta contra el API Java legacy y NestJS                                                                     | `JAVA_BASE_URL`, `NEST_BASE_URL`; `PARITY_ROUTE` es opcional                                                                                      |

No asumas una ruta absoluta para la colección Bruno: cada desarrollador puede
organizar sus repositorios de forma distinta. La colección de Catálogos es una
referencia externa, no una suite implementada ni ejecutada por este microservicio.

> `pnpm smoke` no lee `MICROSERVICE_PORT`, `MICROSERVICE_PREFIX` ni `MICROSERVICE_VERSION`. Úsalo solo con un servidor compatible con `PORT` y `/health`.

## 4. Contrato HTTP y seguridad

### Referencia externa: contrato legacy de Catálogos

Catálogos no es parte de este microservicio y no tiene módulo, endpoints ni
persistencia local aquí. La siguiente información sirve únicamente para
consultar el contrato del servicio Java legacy y sus fixtures Bruno; no describe
funcionalidad implementada en este repositorio.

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
| `ProxyAuthGuard`              | Protege las operaciones de `LogbookController`     |
| `AuditConsumerGuard`          | Autoriza el consumidor en las operaciones de Bitácora |
| Cifrado corporativo          | Es independiente de autenticación/autorización    |
| `x-id-correlacion`           | Correlación y trazabilidad                         |

No registres valores de tokens ni headers. Redacta credenciales y PII en logs,
métricas, trazas y fixtures. Conserva únicamente `idCorrelacion`, operación,
estado y latencia; no hay gateway local ni métricas operativas en memoria.

### Contrato nuevo de coordinación de auditoría

La API de coordinación de auditoría (`preparar`, `confirmar`, `cancelar` y
`reconciliación`) no existe en el servicio Java legacy ni en sus fixtures
Bruno. Por lo tanto, su ausencia en Java/Bruno no es un bloqueo para actualizar
el contrato nuevo documentado en
`docs/portal-divisas-configuraciones-bitacora-v1_0.yaml`. Para esta API, usar como
referencia el OpenSpec aprobado, la implementación Nest y sus pruebas; conservar
el contrato legacy de las demás operaciones `Portal-Divisas` sin extenderle
requisitos de paridad que no aplican.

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
- telemetría correlacionable mediante `idCorrelacion` y logs estructurados.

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
- Catálogos es un servicio externo: no crear ni retirar un módulo local de
  Catálogos como parte de cambios de este microservicio.
