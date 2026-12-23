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

## 2. Spec Driven Development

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

## 3. Reglas de código y artefactos

- Sigue la filosofía y buenas prácticas de **Clean Code**.
- Usa nombres de clases, métodos, funciones y variables en inglés.
- Toda conversación, explicación y reporte hacia el usuario va en **Español de México** (tuteo, «tú»). Nada de voseo rioplatense («podés», «contanos», «activá»).
- Si un componente existente no cumple esta regla, actualízalo conforme al alcance del cambio.
