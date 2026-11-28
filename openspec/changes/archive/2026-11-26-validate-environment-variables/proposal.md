# Proposal

## Why

El microservicio ya carga `.env` mediante `dotenv` y cuenta con `envalid` y
`@nestjs/config`, pero la validación actual está mezclada con `loadConfig()` y
solo cubre parcialmente el contrato de ambiente. Esto permite que variables
inválidas o faltantes lleguen a módulos corporativos, y hace que los errores
aparezcan tarde o de forma distinta entre ejecuciones locales, pruebas y
producción.

Se necesita adoptar el mecanismo documentado en
`docs/validacion-variables-ambiente.md`, tomando como referencia
`microservice-tdm-superviser`, sin modificar el contrato HTTP
`Portal-Divisas`, las operaciones de catálogo ni la selección existente entre
MongoDB, DocumentDB y memoria.

## What Changes

- Crear un validador central `validateEnv` basado en `envalid`.
- Cargar `.env` y ejecutar una validación temprana antes de componer los
  módulos de NestJS.
- Registrar `ConfigModule.forRoot` como módulo global, con caché, fábrica de
  configuración y `validate: validateEnv`.
- Mantener `MICROSERVICE_PORT` obligatorio y configurable; no introducir un
  puerto fijo implícito.
- Validar tipos, choices, defaults y variables obligatorias de los caminos
  productivos activos: servidor, persistencia, catálogos, proxy, seguridad,
  criptografía y monitoreo habilitado.
- Mantener la validación condicional: `USE_IN_MEMORY=true` o `NODE_ENV=test`
  no exige conexiones externas ni secretos productivos de persistencia.
- Conservar los alias de headers legacy de Portal-Divisas y la configuración
  de colecciones.
- Evitar que errores, logs o fixtures expongan tokens, secretos, llaves,
  credenciales o PII.
- Agregar pruebas positivas y negativas para el validador y su integración con
  la configuración existente.

## Capabilities

### New Capabilities

- `environment-validation`: contrato, carga, normalización y fallo seguro de
  variables de ambiente.

### Modified Capabilities

Ninguna. La validación formaliza el comportamiento de configuración y refuerza
las precondiciones ya existentes de persistencia y seguridad, sin cambiar sus
requisitos funcionales ni el contrato HTTP.

## Impact

- Archivos de configuración y composición: `src/validate-env.ts`,
  `src/config/config.ts`, `src/app.module.ts` y, si se requiere para consumir
  la configuración agrupada, `src/main.ts`.
- Contrato documental: `.env.example` y documentación específica del contrato
  de ambiente.
- Pruebas: `tests/config.test.ts`, una prueba dedicada al validador y pruebas
  de composición si la inicialización global cambia.
- Dependencias: no se planean paquetes nuevos; `dotenv`, `envalid` y
  `@nestjs/config` ya existen en `package.json`.
- No se modifican rutas, payloads, envelopes, códigos `Portal-Divisas`,
  nombres de colecciones ni modelos de dominio.
