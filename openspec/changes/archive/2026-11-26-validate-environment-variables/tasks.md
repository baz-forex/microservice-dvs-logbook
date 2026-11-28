# Tasks

## 1. Contrato e inventario de ambiente

- [x] 1.1 Comparar `.env.example`, `src/config/config.ts`, `src/app.module.ts`,
  `src/main.ts`, los módulos corporativos y el repositorio de referencia para
  producir la matriz final de variables, verificándola contra
  `docs/validacion-variables-ambiente.md`.
- [x] 1.2 Actualizar `.env.example` con nombres, tipos implícitos, condiciones y
  defaults no sensibles, verificando que no contenga secretos, credenciales,
  llaves privadas o valores operativos reales.
- [x] 1.3 Documentar la diferencia entre variables productivas consumidas y
  placeholders no consumidos, verificando que el contrato no exija variables
  sin consumidor runtime.

## 2. Validador central

- [x] 2.1 Crear `src/validate-env.ts` con reglas explícitas para entorno,
  servidor, persistencia, colecciones, proxy, seguridad, criptografía y
  monitoreo, verificando que cada variable contractual tenga una regla.
- [x] 2.2 Validar `MICROSERVICE_PORT` como puerto obligatorio y configurable,
  además de URL, `NODE_ENV`, `MICROSERVICE_PREFIX` y
  `MICROSERVICE_VERSION`, verificando los casos válidos, ausentes e inválidos.
- [x] 2.3 Implementar la selección condicional de MongoDB o DocumentDB y la
  excepción de `USE_IN_MEMORY=true` y `NODE_ENV=test`, verificando que el motor
  inactivo no sea requerido.
- [x] 2.4 Validar tipos numéricos, choices, nombres obligatorios de colecciones y aliases
  legacy de headers, verificando que los consumidores reciban valores
  normalizados y nombres efectivos compatibles con Portal-Divisas.
- [x] 2.5 Implementar un reporter sanitizado para errores de ambiente,
  verificando que no imprima valores de secretos, tokens, headers,
  credenciales, llaves, PII ni el mapa completo de `process.env`.

## 3. Integración con la composición NestJS

- [x] 3.1 Cargar `.env` y ejecutar la validación temprana antes de la
  composición estática de módulos, verificando que un ambiente inválido falle
  antes de `listen`.
- [x] 3.2 Registrar `ConfigModule.forRoot` como global, con caché, fábrica de
  configuración y callback `validate`, verificando que la configuración esté
  disponible mediante `ConfigService`.
- [x] 3.3 Mantener `AppConfig` como frontera de los repositorios y guards,
  ajustando `loadConfig`, `AppModule`, `main.ts` o `CatalogsModule` solo donde
  sea necesario, verificando que MongoDB, DocumentDB y memoria conserven su
  composición exclusiva.
- [x] 3.4 Cubrir la doble invocación potencial de la validación temprana y de
  NestJS, verificando idempotencia y ausencia de efectos acumulativos en
  `process.env`.

## 4. Pruebas del contrato de ambiente

- [x] 4.1 Crear pruebas unitarias dedicadas a `validateEnv` con restauración de
  `process.env`, verificando ambiente válido, defaults, conversiones y aliases.
- [x] 4.2 Probar variables faltantes y formatos inválidos para puerto, URL,
  `NODE_ENV`, motor, MongoDB, DocumentDB y dependencias productivas,
  verificando errores sanitizados y fallo antes del arranque.
- [x] 4.3 Probar memoria y entorno `test`, verificando que no exijan
  persistencia externa ni secretos productivos de persistencia.
- [x] 4.4 Probar monitoreo habilitado y deshabilitado, verificando que las
  variables AWS solo sean obligatorias cuando el módulo está activo.
- [x] 4.5 Extender las pruebas existentes de configuración y composición,
  verificando que no cambien headers legacy, rutas, repositorios, envelopes ni
  las 14 operaciones de catálogo.

## 5. Verificación integrada

- [x] 5.1 Ejecutar `pnpm type-check` y corregir incompatibilidades de tipos,
  verificando que finalice correctamente.
- [x] 5.2 Ejecutar `pnpm lint` y `pnpm architecture`, verificando que la
  validación no introduzca dependencias prohibidas hacia el dominio.
- [x] 5.3 Ejecutar `pnpm test` y `pnpm build`, verificando la suite completa y
  la compilación de `src`.
- [x] 5.4 Ejecutar `pnpm test:contract` cuando esté disponible la colección
  Bruno, verificando las 14 operaciones, casing, headers y envelopes sin
  registrar credenciales.
- [x] 5.5 Ejecutar `pnpm test:e2e` y `pnpm test:parity` únicamente con sus
  bases externas configuradas, verificando routing y paridad sin almacenar
  tokens, headers ni PII.
- [x] 5.6 Documentar la evidencia de validación y cualquier comprobación
  pendiente contra AWS DocumentDB, Secrets Manager, certificados, red
  corporativa o gateway, verificando que los registros estén redactados.
