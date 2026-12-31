# Design

## Context

La implementación de referencia está en `../microservice-dvs-catalogs`, en
`catalog-encryption.interceptor.ts`, `catalog-crypto.dto.ts` y
`catalog-encryption.decorator.ts`. Catalogs conserva las clases de metadata en
el handler y delega el descifrado/cifrado en `EncryptionInterceptorV2`; su
adaptador sólo normaliza el tipo especial `activo` y desacopla respuestas que
no tienen envelope Portal-Divisas.

Logbook necesita conservar diferencias legítimas: documentos funcionales
anidados, respuestas legacy, rutas de coordinación, tipos DTO propios y el
envelope de `Portal-Divisas-Configuraciones-Bitacora`. La metadata y el flujo
corporativo no deben duplicarse ni depender del código fuente de Catalogs.

## Goals / Non-Goals

**Goals:**

- Reproducir el patrón de Catalogs para que `EncryptionInterceptorV2` lea la
  metadata `decryptionClass`/`encryptionClass` del handler original.
- Eliminar la lista fija de campos y las clases dinámicas que actualmente
  reemplazan el handler dentro del contexto adaptado.
- Mantener metadata explícita por operación, incluyendo los campos de
  `AuditQueryDto` que estén aprobados por el contrato.
- Conservar el recorrido de documentos funcionales anidados y la adaptación
  del envelope de Logbook.
- Mantener el orden de guards y la ejecución después de la autorización
  corporativa.

**Non-Goals:**

- No importar código interno de Catalogs ni crear una dependencia entre
  microservicios.
- No cambiar rutas, métodos, status, autorización, algoritmos corporativos o
  datos persistidos.
- No cifrar headers, tokens, llaves, correlación ni campos públicos del
  envelope.
- No convertir todos los campos del body por heurística ni usar una lista
  global compartida entre DTOs.

## Decisions

### 1. Usar `EncryptionInterceptorV2` con el handler original

El adaptador de Logbook conservará el `ExecutionContext` original al delegar en
`EncryptionInterceptorV2`, igual que Catalogs. La metadata definida por
`UseLogbookEncryption` será la fuente de verdad para request y response.

**Alternativa descartada:** crear `metadataHandler` y reemplazar `getHandler`.
Esa estrategia desacopla la metadata declarada del endpoint y fue la causa de
que `QueryAuditRequestEncryption` no tuviera efecto.

### 2. Mantener clases de metadata explícitas por operación

Las clases `RegisterAuditRequestEncryption`, `QueryAuditRequestEncryption` y
`CoordinationRequestEncryption` declararán únicamente los campos protegidos de
su contrato. `LogbookResponseEncryption` declarará el resultado funcional,
mientras el adaptador agregará metadata recursiva para los documentos
autorizados por Logbook.

**Alternativa descartada:** descubrir propiedades desde el objeto recibido o
detectar ciphertext en todas las propiedades. Eso permitiría cifrar campos no
autorizados y rompería la frontera del envelope.

### 3. Aplicar una adaptación mínima sobre el patrón de Catalogs

El interceptor local conservará sólo adaptaciones que Catalogs no necesita:
normalización de tipos funcionales de Logbook, recorrido recursivo de
documentos/arreglos y preservación del envelope legacy. La adquisición de
llaves y primitivas seguirá en `EncryptionInterceptorV2`.

**Alternativa descartada:** copiar el módulo de Catalogs o implementar una
segunda criptografía local. Eso violaría el bounded context y produciría dos
contratos de seguridad.

### 4. Resolver valores no cifrados sin romper validación

Los campos opcionales o valores que el contrato permita en claro deberán
seguir el mismo patrón de Catalogs: no se enviarán a descifrado cuando no
contengan ciphertext válido y se restaurarán sin alterar la validación. Los
campos obligatoriamente cifrados deberán tener una prueba de rechazo ante
material ausente o inválido según el contrato aprobado.

### 5. Verificar por composición y por HTTP

Las pruebas deberán comprobar metadata en cada handler, el orden de guards, el
body recibido por el handler, round-trip de tipos y exclusión del envelope.
Los dobles usarán material sintético y nunca credenciales, llaves reales,
ciphertexts productivos o PII.

## Risks / Trade-offs

- **[Metadata corporativa no encontrada]** → probar que el contexto original
  conserva `decryptionClass` y `encryptionClass` antes de delegar.
- **[Campo opcional tratado como ciphertext inválido]** → reproducir la
  protección de Catalogs para omitir temporalmente valores no cifrados y
  restaurarlos antes del handler.
- **[Pérdida de tipos en documentos anidados]** → conservar normalización
  específica y agregar pruebas para string, boolean, número, arreglo y objeto.
- **[Envelope parcialmente cifrado]** → inspeccionar todos los campos públicos
  en respuestas exitosas y de error.
- **[Cambio inadvertido de autorización]** → mantener `KeysGuard`,
  `AuditConsumerGuard` y `ProxyAuthGuard` sin duplicar ni reordenar guards.
- **[Incompatibilidad con consumidores legacy]** → conservar rutas, métodos,
  status, casing y envelope; documentar explícitamente los campos cifrados.

## Migration Plan

1. Comparar la versión de Catalogs y fijar la matriz de metadata de Logbook.
2. Ajustar el adaptador, sin modificar contratos de dominio ni persistencia.
3. Actualizar pruebas unitarias, de composición y HTTP con fixtures sintéticos.
4. Ejecutar build, type-check, arquitectura, lint, pruebas y validación estricta
   de OpenSpec.
5. Desplegar como cambio de código; no requiere migración de documentos.

Rollback: restaurar el adaptador anterior o los usos corporativos aprobados,
retirar la política custom sólo si los gates de contrato lo autorizan y repetir
las pruebas de compatibilidad. No borrar datos ni modificar llaves.
