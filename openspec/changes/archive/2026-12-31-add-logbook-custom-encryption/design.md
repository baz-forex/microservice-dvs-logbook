# Design

## Context

Ver `proposal.md` y la delta de `logbook-audit`. Actualmente los ocho handlers
de `LogbookController` usan `UseEncryptionV2(null, null)`. La API corporativa
recibe metadata de `decryptionClass`/`encryptionClass`; sin clases con
`EncryptionMethod`, los valores funcionales quedan sin transformación.

Catalogs ya encapsula esa integración mediante un decorador, un interceptor
adaptador y clases de metadata. Su interceptor además evita que el interceptor
corporativo convierta tipos inválidos antes de la validación y conserva el
envelope Portal-Divisas.

## Goals / Non-Goals

**Goals:**

- aplicar una política común de cifrado funcional a los ocho handlers;
- reutilizar `@gs/crypto` y sus guards, sin implementar primitivas criptográficas;
- conservar tipos JSON esperados por DTOs y casos de uso;
- dejar legibles envelope, status, headers de correlación y errores públicos;
- proteger objetos funcionales anidados sin publicar texto claro ante una falla;
- mantener autorización previa, redacción, DDD, rutas y contratos actuales.

**Non-Goals:**

- cifrar headers HTTP, status, `mensaje`, `folio`, `codigo`, `info` o `detalle`;
- cifrar o migrar datos ya persistidos;
- cambiar algoritmos, llaves, endpoints, persistencia o contrato legacy;
- crear un módulo de Catálogos o copiar su dominio;
- certificar credenciales o servicios corporativos reales.

## Decisions

### 1. Decorador custom de Logbook

Crear `UseLogbookEncryption` como decorador de presentación. Compondrá el guard
corporativo de llaves, metadata de las clases request/response y el interceptor
custom de Logbook. Se usará en cada handler en lugar de
`UseEncryptionV2(null, null)`.

**Alternativa descartada:** mantener `UseEncryptionV2` directo. No permite
declarar la frontera funcional de Logbook ni proteger estructuras arbitrarias de
auditoría.

### 2. Interceptor adaptador sobre `EncryptionInterceptorV2`

El interceptor custom delegará la adquisición de llaves y las primitivas en
`EncryptionInterceptorV2`, pero controlará el alcance:

1. identificar el payload funcional de cada DTO;
2. desencriptarlo antes de `ValidationPipe`/controller;
3. ejecutar el handler sólo después de una transformación válida;
4. separar el envelope generado por los filtros/interceptores de los datos
   funcionales;
5. encriptar únicamente el resultado funcional, incluyendo objetos y arreglos
   anidados;
6. reinsertar el resultado protegido sin alterar metadata corporativa.

La clasificación del envelope será estructural y explícita; no se basará en
encriptar todo el objeto y después intentar recuperar campos por heurística.

**Alternativa descartada:** añadir `@EncryptionMethod` a cada propiedad de
cada DTO y respuesta. No cubre los documentos anidados de auditoría ni todos
los shapes de coordinación sin duplicar modelos de presentación.

### 3. Metadata por operación y tipos

Definir metadata de presentación para los payloads de registro, consultas y
coordinación. Los campos JSON arbitrarios (`datosAnteriores`,
`datosActuales`, `datosVerificados` y resultados funcionales) se recorrerán
recursivamente con una política explícita, mientras que identificadores,
acciones, descripciones y fechas conservarán su tipo esperado.

Los valores escalares que la biblioteca devuelva como cadenas deberán
normalizarse de acuerdo con el DTO antes de validación; no se aceptará una
conversión global que cambie booleanos, números u objetos a texto.

**Alternativa descartada:** cifrar sólo las propiedades conocidas de primer
nivel. Dejaría documentos funcionales anidados en texto claro.

### 4. Orden de seguridad

El decorador conservará el orden existente: autenticación del proxy, obtención
de llaves/acceso corporativo, autorización de consumidor y sólo después
desencriptado y ejecución. Un rechazo previo no debe intentar descifrar,
persistir ni generar logs con payload.

### 5. Envelope y errores

El interceptor no transformará responses de error ni metadata pública. Si falla
el cifrado de datos funcionales de una respuesta exitosa, abortará la respuesta
antes de publicar el resultado claro y delegará al filtro corporativo para
generar un error sanitizado con correlación.

## Risks / Trade-offs

- **[Tipos escalares alterados por descifrado]** → normalizadores por operación y
  pruebas de round-trip para string, boolean, número, arreglo y objeto.
- **[Envelope parcialmente cifrado]** → pruebas que inspeccionen cada campo
  público en éxito y error, además de headers y status.
- **[Documentos funcionales inesperados]** → recorrido recursivo con límites,
  rechazo seguro de ciclos/valores no JSON y no publicación ante fallo.
- **[Cambio inadvertido en autorización]** → reflexión y pruebas HTTP que
  comprueben rechazo antes del caso de uso, sin duplicar guards.
- **[Incompatibilidad con Java/Bruno]** → fixtures legacy sin cambios y
  comparación explícita del envelope; la encriptación funcional se documenta
  como requisito del runtime NestJS aprobado.
- **[Fuga en logs]** → pruebas de redacción con ciphertext, plaintext,
  excepciones y metadata sintética.

## Migration Plan

1. Implementar metadata, interceptor y decorador en `presentation`.
2. Sustituir los ocho usos del decorador corporativo directo.
3. Ejecutar pruebas unitarias de transformación y HTTP de todos los handlers.
4. Verificar build, type-check, architecture, lint, fixtures, Swagger y suites
   de compatibilidad.
5. Habilitar el comportamiento por despliegue de código; no requiere migración
   de documentos.

Reversión: restaurar los ocho usos de `UseEncryptionV2(null, null)`, retirar
los archivos custom y sus pruebas, y repetir las suites de contrato. No borrar
datos ni cambiar llaves, configuración de proxy o colecciones.
