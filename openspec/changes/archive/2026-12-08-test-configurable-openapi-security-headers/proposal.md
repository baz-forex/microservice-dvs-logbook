# Proposal

## Why

La prueba actual de OpenAPI usa los nombres de headers de la configuración
predeterminada y construye su propio `DocumentBuilder`. Por ello no detectaría
una regresión en la propagación de nombres alternativos ni garantiza que la
prueba inspeccione el mismo documento que publica la aplicación.

## What Changes

- Ampliar la cobertura HTTP para generar/inspeccionar el documento OpenAPI de la
  aplicación con nombres sintéticos alternativos para los headers corporativos.
- Verificar que `components.securitySchemes` use esos nombres y que todas las
  operaciones de Bitácora conserven el requisito combinado de seguridad y
  `x-id-consumidor` requerido.
- Reutilizar el documento generado por el mismo camino de configuración que usa
  la aplicación, en vez de reconstruir una configuración Swagger paralela en la
  prueba.
- Restaurar cualquier variable de entorno modificada por la prueba. No cambiar
  comportamiento HTTP, credenciales, rutas ni seguridad runtime.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

Ninguna. Es un cambio de cobertura de prueba para verificar el contrato OpenAPI
ya establecido; `.openspec.yaml` declara `skip_specs: true`.

## Impact

- **Pruebas:** `tests/http.test.ts` y, si se requiere extraer la generación del
  documento, una función de bootstrap en `src/main.ts`.
- **APIs y dependencias:** sin cambios externos ni dependencias nuevas.
- **Seguridad:** solo nombres sintéticos en la prueba; no se alteran headers,
  valores de credenciales ni guards en runtime.
