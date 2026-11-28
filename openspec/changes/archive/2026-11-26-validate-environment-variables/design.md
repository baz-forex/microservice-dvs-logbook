# Design

## Context

El servicio importa `dotenv/config` desde `src/config/config.ts` y expone
`loadConfig()` con validación manual de puerto, motor y variables de
persistencia. `AppModule` invoca `loadConfig()` durante la composición y
`CatalogsModule` vuelve a consumirlo para seleccionar MongoDB, DocumentDB o
memoria. `@nestjs/config` y `envalid` ya están instalados, pero
`ConfigModule.forRoot` no está registrado.

El repositorio de referencia separa el validador, la fábrica de configuración
y el registro global de NestJS. La adaptación debe respetar el contrato
condicional de este servicio y no copiar variables que no tengan consumidor
runtime.

## Goals / Non-Goals

**Goals:**

- Centralizar el contrato de ambiente en una validación explícita.
- Rechazar configuraciones inválidas antes de abrir el puerto.
- Mantener `MICROSERVICE_PORT` obligatorio, configurable y sin valor fijo
  asumido.
- Validar los caminos productivos habilitados y conservar la excepción de
  memoria/pruebas.
- Integrar configuración global de NestJS sin romper `AppConfig`.
- Mantener compatibilidad de persistencia, headers, rutas, envelopes y logs
  redactados.

**Non-Goals:**

- No migrar MongoDB a Mongoose ni cambiar `@gs/documentdb`.
- No modificar casos de uso, entidades, puertos ni contratos HTTP.
- No activar integraciones placeholder de S3 u otros servicios sin consumidor.
- No registrar secretos, tokens o valores completos de variables.

## Decisions

### 1. `validateEnv` será el contrato de ambiente

Se agregará `src/validate-env.ts` con reglas explícitas para servidor,
persistencia, colecciones, proxy, seguridad, criptografía y monitoreo.

El conjunto de reglas será condicional:

- `mongodb` exige `MONGO_URI` y `CATALOGS_DB`.
- `documentdb` exige las seis variables corporativas ya definidas en la
  especificación de conectividad.
- `USE_IN_MEMORY=true` o `NODE_ENV=test` evita requisitos de conexiones
  externas.
- `AWS_LOG_ENABLED=true` exige el bloque de monitoreo.

Los doce nombres de colección son configuración obligatoria. Se mantiene una
lista única de sus claves para que `validateEnv` y `loadConfig` compartan el
inventario sin duplicar nombres ni introducir defaults implícitos.

Se usará el validador adecuado para puertos, números, URLs y choices. El
puerto no tendrá default; la URL podrá derivarse del puerto ya validado cuando
no se declare explícitamente.

Se elige un contrato condicional sobre exigir simultáneamente todas las
variables porque permite validar producción sin bloquear la modalidad de
memoria ni exigir credenciales del motor inactivo.

### 2. La validación será temprana y también oficial para NestJS

La configuración cargará `.env` antes de consumir `process.env` y ejecutará la
validación temprana para proteger la composición estática de `AppModule` y
`CatalogsModule`.

`AppModule` registrará un `ConfigModule` global con caché, fábrica de
configuración y callback de validación. La eventual doble invocación
—validación temprana y callback de NestJS— será idempotente y se cubrirá en
pruebas.

Se descarta depender únicamente del callback de NestJS porque parte de la
composición dinámica actual ocurre al evaluar módulos, antes de que Nest
termine de inicializar el contenedor.

### 3. `AppConfig` seguirá siendo la frontera interna

`loadConfig()` conservará el modelo plano consumido por repositorios y guards.
La fábrica registrada en NestJS podrá exponer la configuración agrupada para
`ConfigService`, pero no se trasladarán reglas de ambiente al dominio ni a
los adaptadores.

Los consumidores existentes se ajustarán solo cuando sea necesario para
eliminar lecturas duplicadas. Los headers efectivos continuarán disponibles
para Swagger, guards y documentación.

### 4. Los aliases legacy se normalizarán sin cambiar Portal-Divisas

`PROXY_HEADER_NAME` y `SECURITY_HEADER_NAME` serán los nombres canónicos.
`PROXY_TOKEN_HEADER` y `PROXY_ACCESS_HEADER` seguirán aceptándose como
aliases de entrada cuando no exista el nombre canónico. La configuración
resultante usará un único nombre efectivo.

No se cambiarán los headers publicados, estados 401/403, códigos de error,
envelopes ni el guard corporativo elegido.

### 5. Las variables productivas se validarán por camino habilitado

Fuera de memoria/pruebas, se validarán las variables que consumen los módulos
corporativos activos de proxy, seguridad, criptografía y monitoreo. Los
nombres existentes en `.env.example` que sean solo placeholders permanecerán
documentados, pero no se convertirán en requisitos runtime hasta tener un
consumidor explícito.

Esta decisión evita que el inventario histórico del archivo de ejemplo
defina dependencias inexistentes y conserva la posibilidad de activar cada
integración de forma controlada.

### 6. El reporter de errores será seguro

El reporte de validación listará nombres de variables y categorías de regla
incumplida, sin imprimir valores. Los logs de arranque conservarán la
correlación disponible, pero nunca incluirán el mapa completo de ambiente,
tokens, headers, secretos, llaves, credenciales o PII.

### 7. Las pruebas aislarán `process.env`

Se agregará una suite dedicada al validador con mapas de ambiente controlados.
Cada caso restaurará `process.env` para evitar contaminación entre escenarios.
Se probarán defaults, normalización, variables faltantes, formatos inválidos,
ambos motores, memoria/pruebas, monitoreo, aliases y errores sanitizados.

No se conectará a MongoDB, DocumentDB, AWS Secrets Manager ni gateways
externos en las pruebas unitarias.

## Risks / Trade-offs

- **[Riesgo]** Hacer obligatorias variables productivas puede revelar
  ambientes incompletos que antes iniciaban parcialmente. → Actualizar
  `.env.example`, documentar la matriz y validar con errores sanitizados.
- **[Riesgo]** La doble invocación del validador puede afectar módulos que
  muten `process.env`. → Mantener la operación idempotente y probar ambos
  puntos de entrada.
- **[Riesgo]** Los números normalizados no coinciden con el tipo declarado de
  `process.env`. → Aislar el cast en la frontera de configuración y convertir
  explícitamente en adaptadores que requieran cadenas.
- **[Riesgo]** Los paquetes privados pueden requerir nombres adicionales. →
  Confirmar el contrato de las versiones instaladas antes de aplicar y no
  inventar aliases.
- **[Riesgo]** Un cambio accidental en defaults de headers rompería
  Portal-Divisas. → Mantener aliases legacy y pruebas de contrato.

## Migration Plan

1. Documentar la matriz final de variables en `.env.example` y la
   documentación del contrato.
2. Crear el validador con reglas condicionales y reporter seguro.
3. Integrar la carga temprana, la fábrica y `ConfigModule.forRoot`.
4. Ajustar `AppModule`, `main.ts` y consumidores solo para usar valores
   normalizados.
5. Añadir pruebas unitarias, de composición y de arranque inválido.
6. Ejecutar type-check, arquitectura, Vitest, build y pruebas de contrato
   disponibles.
7. Verificar paridad con Java/Bruno sin almacenar headers, tokens ni
   credenciales.

El rollback consiste en retirar el registro de configuración validada y
restaurar la validación manual anterior de `loadConfig()`. No requiere
migración ni rollback de datos.

## Open Questions

No hay decisiones pendientes que cambien el alcance, el contrato o la
estrategia definida.
