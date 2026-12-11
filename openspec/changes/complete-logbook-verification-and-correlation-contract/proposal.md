# Proposal

## Why

La verificación del cambio `align-corporate-logger-correlation-headers`
identificó advertencias de cobertura, documentación y validación de integración
que impiden cerrar la evidencia con claridad. Además, aunque el runtime acepta y
genera `x-id-correlacion`, Swagger no lo muestra explícitamente como header
opcional en todas las operaciones de `eventos-de-auditoria`, lo que puede
confundir a los consumidores.

## What Changes

- Agregar pruebas para el fallo de inicialización del monitoreo corporativo,
  verificando que no exista fallback inseguro.
- Agregar pruebas para confirmar que las URLs HTTP registradas no incluyan
  query strings ni valores sensibles.
- Actualizar el seguimiento OpenSpec para reflejar que las aprobaciones ya
  fueron registradas.
- Alinear la versión del documento Swagger generado por NestJS con el contrato
  aprobado `1.1.0`.
- Ejecutar las pruebas de integración MongoDB de eventos y coordinación cuando
  exista un MongoDB de pruebas controlado, usando únicamente colecciones
  sintéticas y temporales.
- Declarar `x-id-correlacion` como header opcional en Swagger para todas las
  operaciones bajo `/interno/eventos-de-auditoria`:
  `POST` base, `preparar`, `confirmar`, `cancelar`, `reconciliacion` y `GET`
  por `claveIdempotencia`.
- Mantener obligatorios `token`, `x-id-acceso` y `x-id-consumidor`; cuando
  `x-id-correlacion` no se envíe, el runtime continuará generándolo y
  propagándolo.
- Actualizar el contrato YAML, inventario, seguridad, README, prompts y
  pruebas de OpenAPI para que la visibilidad del header sea consistente.

No se cambiarán los métodos, rutas, envelopes, reglas de autorización,
persistencia, idempotencia ni la semántica de generación de correlación.

## Capabilities

### New Capabilities

<!-- No se introduce una capability independiente; el cambio modifica contratos
     y evidencia de capabilities existentes. -->

### Modified Capabilities

- `corporate-request-security`: declarar `x-id-correlacion` como header
  opcional visible en OpenAPI para todas las operaciones de auditoría interna,
  conservando los headers corporativos obligatorios.
- `logbook-audit`: mantener la correlación opcional de entrada y su generación
  automática, haciendo explícita su documentación en cada endpoint
  `eventos-de-auditoria`.

## Impact

- Código: `src/main.ts` y la configuración/documentación OpenAPI del
  `LogbookController`.
- Pruebas: logging HTTP, bootstrap/monitoreo, generación OpenAPI e integración
  MongoDB.
- Documentación: contrato YAML, inventario, matriz de seguridad, README,
  prompts y seguimiento OpenSpec.
- Dependencias externas de prueba: MongoDB local o ambiente de integración
  controlado; no se usarán colecciones productivas ni credenciales reales.
- No se requieren nuevas dependencias de runtime ni cambios de esquema o
  persistencia.
