# Design

## Context

La implementación usa `UseLogbookEncryption` sobre ocho handlers y delega las
primitivas en `EncryptionInterceptorV2`. Los requests declaran campos
`AES_GCM`, mientras el response declara `resultado` con `RSA_OAEP`. El GET
legacy por identificador devuelve un objeto plano; `ResponseInterceptor` lo
envuelve después de que la frontera criptográfica ya terminó, por lo que el
interceptor no observa la propiedad `resultado`.

## Goals / Non-Goals

**Goals:**

- Cubrir todos los campos funcionales aprobados de request y response en los
  ocho endpoints.
- Desencriptar requests con `AES_GCM` y cifrar responses con `RSA_OAEP`.
- Garantizar que el envelope exista antes de la transformación del response.
- Mantener intactos guards, rutas, métodos, status, correlación y persistencia.
- Proteger objetos y arreglos anidados sin cifrar campos públicos.

**Non-Goals:**

- No cambiar algoritmos corporativos, llaves, headers o contratos de error.
- No cifrar tokens, headers, status, correlación ni metadata del envelope.
- No crear dependencias con el servicio externo de Catalogs.
- No modificar documentos persistidos ni agregar migraciones.

## Decisions

### 1. Normalizar el response del GET dentro del controller

`getAuditEvent()` usará el mismo helper `response(...)` que la consulta
filtrada, de modo que el resultado llegue al interceptor como
`{ mensaje, folio, resultado }`. Esto conserva el contrato HTTP final, porque el
interceptor global detecta un `ApiResponse` existente y no lo vuelve a envolver.

**Alternativa descartada:** cifrar el objeto raw y dejar que el interceptor
global lo envuelva después. La metadata del envelope no existiría durante el
cifrado y sería fácil transformar campos que deben permanecer públicos.

### 2. Separar algoritmo por dirección

La rutina que agrega metadata anidada recibirá el método explícito. Los campos de
request usarán `AES_GCM`; los campos de response, incluidos documentos y
arreglos funcionales anidados, usarán `RSA_OAEP`. La metadata raíz declarada por
cada clase seguirá siendo la fuente de verdad.

**Alternativa descartada:** reutilizar `AES_GCM` para ambos sentidos. Contradice
el contrato aprobado para responses y puede producir ciphertext incompatible
con los consumidores.

### 3. Completar metadata por operación

Cada clase de request declarará sólo los campos funcionales de su DTO:
consulta, registro y coordinación. `LogbookResponseEncryption` declarará
`resultado` con `RSA_OAEP`; los campos públicos del envelope quedarán ausentes.

**Alternativa descartada:** detectar ciphertext en todas las propiedades. La
heurística podría cifrar identificadores, correlación o campos públicos no
autorizados.

### 4. Mantener la frontera de seguridad

La delegación conservará el `ExecutionContext` original y seguirá ocurriendo
después de `ProxyAuthGuard`, `KeysGuard` y `AuditConsumerGuard`. Una falla de
transformación abortará antes del caso de uso o antes de publicar el resultado.

## Risks / Trade-offs

- **Envelope creado demasiado tarde** → normalizar el GET antes de delegar y
  agregar una prueba de reflexión/HTTP del response.
- **Algoritmo incorrecto en metadata anidada** → pruebas que inspeccionen
  `getEncryptionMethod` para raíz y hojas con `RSA_OAEP`.
- **Campos opcionales en claro rechazados por la biblioteca** → retirarlos
  temporalmente sólo mientras se aplica la política y restaurarlos antes de la
  validación.
- **Fuga de campos públicos** → probar `codigo`, `mensaje`, `folio`, `info`,
  `detalle`, status y correlación en éxito y error.
- **Regresión legacy** → ejecutar compatibilidad Java/Bruno sintética y las
  ocho rutas sin cambiar métodos, paths, status ni persistencia.

## Migration Plan

1. Actualizar metadata y adaptador de cifrado.
2. Normalizar la respuesta del GET por identificador.
3. Agregar pruebas unitarias, de composición y HTTP con material sintético.
4. Actualizar contrato y guía de integración.
5. Ejecutar todos los gates de build, arquitectura, pruebas y OpenSpec.

Rollback: restaurar el response raw anterior y las clases de metadata previas,
sin modificar documentos persistidos ni llaves corporativas.
