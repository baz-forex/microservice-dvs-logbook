# Design

## Context

El runtime ya genera y propaga `x-id-correlacion` cuando no se recibe, y los
headers obligatorios de autenticación/autorización permanecen configurables o
protegidos por el proxy corporativo. La evidencia de verificación quedó
incompleta por dos escenarios sin prueba directa, dos suites MongoDB omitidas,
una referencia OpenSpec desactualizada y una versión Swagger distinta de la
versión contractual aprobada.

La documentación OpenAPI generada por NestJS declara los headers obligatorios,
pero no muestra explícitamente `x-id-correlacion` en las seis operaciones bajo
`/interno/eventos-de-auditoria`.

## Goals / Non-Goals

**Goals:**

- Cerrar las advertencias de verificación con pruebas reproducibles y evidencia
  de integración controlada.
- Alinear Swagger generado, contrato YAML y documentación OpenSpec con la
  versión contractual `1.1.0`.
- Mostrar `x-id-correlacion` como header opcional únicamente en las seis
  operaciones de `eventos-de-auditoria`.
- Preservar la generación automática de correlación, autenticación,
  autorización, idempotencia y headers obligatorios existentes.

**Non-Goals:**

- No hacer obligatorio `x-id-correlacion`.
- No modificar rutas, métodos, payloads, envelopes, estados ni códigos HTTP.
- No crear índices, cambiar esquemas, hacer backfill, dual-write o modificar
  datos productivos.
- No habilitar coordinación productiva ni cambiar los gates de despliegue.
- No incorporar nuevas dependencias de runtime.

## Decisions

### 1. Declaración OpenAPI limitada a las operaciones internas

Se declarará `x-id-correlacion` mediante metadata OpenAPI en cada operación
interna: registro base, preparar, confirmar, cancelar, reconciliación y
consulta por clave. No se usará una declaración global del controller porque
también contiene las rutas legacy `/api/bitacora`, cuyo contrato no debe
ampliarse accidentalmente.

**Alternativa descartada:** agregar el header a nivel de controller. Es más
breve, pero expone el parámetro en rutas legacy y hace menos precisa la
superficie contractual.

### 2. Versión única para contrato y Swagger generado

La documentación Swagger generada por NestJS usará `1.1.0`, igual que el YAML
aprobado y el inventario contractual. La prueba HTTP inspeccionará la versión y
la presencia/opcionalidad del header en las seis rutas internas.

**Alternativa descartada:** conservar `1.0` en Swagger como versión técnica
independiente. Mantendría una señal contradictoria para consumidores y
generadores de clientes.

### 3. Pruebas directas de los escenarios advertidos

Se agregarán pruebas sintéticas para:

- propagación de un error de inicialización del logger/monitoreo sin fallback;
- eliminación de query strings y truncamiento seguro de URLs en el logger HTTP.

Las pruebas no imprimirán credenciales ni usarán datos reales.

### 4. Evidencia MongoDB controlada

Las dos suites de integración se ejecutarán sólo cuando estén presentes sus
variables explícitas de ejecución y una URI de MongoDB de pruebas. Cada suite
usará una base y colecciones temporales sintéticas, creará los índices
necesarios dentro de la prueba y eliminará las colecciones al terminar.

**Alternativa descartada:** habilitar las pruebas contra una colección
productiva o reutilizar `MonitoreoClientes`. Eso violaría el alcance de
verificación y las reglas de seguridad del repositorio.

### 5. Corrección documental

La nota de seguimiento de `tasks.md` se actualizará para indicar que la
aprobación ya está registrada y que sólo restan gates/evidencia operativa. No se
marcarán como aprobadas pruebas que permanezcan omitidas.

## Risks / Trade-offs

- **[Risk]** Una operación interna puede quedar sin el header en Swagger.
  → **Mitigation:** prueba parametrizada sobre las seis rutas y revisión del
  documento generado.
- **[Risk]** El header opcional podría interpretarse como obligatorio por un
  cliente. → **Mitigation:** declarar `required: false` y conservar la
  generación automática cuando falte.
- **[Risk]** Las pruebas MongoDB fallen por incompatibilidad del ambiente.
  → **Mitigation:** usar URI explícita, colecciones temporales y reportar la
  falla como evidencia de ambiente, sin modificar datos productivos.
- **[Risk]** El mock de inicialización o logger oculte un fallback inseguro.
  → **Mitigation:** forzar el error en la frontera de carga y comprobar que la
  promesa de arranque rechace sin crear un logger alternativo.

## Migration Plan

1. Actualizar metadata OpenAPI de las seis operaciones internas y la versión
   generada a `1.1.0`.
2. Actualizar YAML, inventario, matriz de seguridad, README, prompts y
   referencias OpenSpec.
3. Agregar pruebas de header opcional, versión Swagger, URL normalizada y fallo
   de inicialización.
4. Ejecutar las suites MongoDB con ambientes sintéticos controlados.
5. Ejecutar pruebas completas, type-check, arquitectura, build y validación
   OpenSpec.
6. Si falla una prueba de contrato o seguridad, no habilitar el cambio y
   conservar la versión/routing anterior.

El rollback consiste en revertir código, metadata OpenAPI y documentación; no
requiere transformar documentos ni modificar persistencia.

## Evidence, rollback and telemetry

Las fuentes de evidencia son el runtime de `src/main.ts` y
`src/modules/logbook/`, las pruebas HTTP/logger/seguridad, el contrato
`docs/portal-divisas-configuraciones-bitacora-v1_0.yaml`, el inventario, la
matriz de seguridad y
`docs/operations/logbook-verification-evidence.md`. Las suites MongoDB usan
únicamente bases y colecciones temporales sintéticas; no escriben en
`MonitoreoClientes`.

El rollback conserva el routing y la versión anterior revirtiendo código,
metadata OpenAPI y documentación, sin backfill, dual-write, cambios de esquema,
índices productivos ni transformación de datos. La telemetría permitida se
limita a `idCorrelacion`, operación, estado, status y latencia; no incluye
tokens, headers, cuerpos, queries, PII, credenciales ni material criptográfico.
