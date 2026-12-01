# Design

## Context

Ver `proposal.md` para la motivación y `specs/corporate-request-security/spec.md` para el contrato. `CommonModule` ya importa y exporta `ProxyModule` y `CryptoModule`, igual que el repositorio de referencia, y ambos proyectos usan las mismas versiones y contenido de `@gs/proxy` y `@gs/crypto`.

La divergencia está en la frontera HTTP. `CatalogsController` usa `CorporateProxyGuard` y un decorador local que ejecuta `CorporateKeysGuard`; `LogbookController` usa un `AuditConsumerGuard` que llama internamente a `ProxyAuthGuard`, pero no ejecuta `KeysGuard`. Además, los módulos sustituyen providers corporativos por implementaciones sintéticas cuando `NODE_ENV=test`, por lo que las pruebas HTTP no ejercitan el comportamiento real.

El contrato `Portal-Divisas`, la separación de bounded contexts y la prohibición de registrar tokens, headers o llaves siguen siendo restricciones obligatorias.

## Goals / Non-Goals

**Goals:**

- Reproducir en los handlers protegidos el patrón del repositorio de referencia: `@UseGuards(ProxyAuthGuard)` y `@UseEncryptionV2(...)`.
- Usar exclusivamente los guards provistos por `@gs/proxy` y `@gs/crypto` para autenticar el token y validar `x-id-acceso`.
- Mantener `AuditConsumerGuard` únicamente como autorización local posterior de `consumerId`.
- Hacer que las pruebas distingan entre composición real y dobles explícitos.
- Conservar rutas, status, envelope, DTOs y separación de contextos.

**Non-Goals:**

- Crear un guard alternativo o copiar la implementación interna de los paquetes corporativos.
- Cambiar firma, algoritmo, issuer, audience, expiración o claims del token; se conserva exactamente la semántica de `ProxyAuthGuard` de la versión instalada.
- Cambiar el servicio de seguridad, el formato de sus llaves o las variables corporativas.
- Modificar persistencia, documentos, índices, datos, cutover o routing.
- Retirar la autorización por `consumerId` aprobada para Bitácora.

## Decisions

### 1. Aplicar los componentes corporativos directamente en cada handler

Los endpoints protegidos importarán `ProxyAuthGuard` desde `@gs/proxy` y `UseEncryptionV2` desde `@gs/crypto`. Cada handler declarará ambos decorators con la misma forma observada en el repositorio de referencia.

Catálogos conservará `CatalogRequestEncryption` y `CatalogResponseEncryption` como clases de metadata para los campos actualmente protegidos. Bitácora usará `UseEncryptionV2(null, null)`: esta variante ya existe en el repositorio de referencia y ejecuta `KeysGuard` sin introducir nuevos campos cifrados en un contrato que actualmente usa payloads planos.

**Alternativas consideradas:**

- Mantener wrappers locales que sólo delegan: descartado porque ocultan la composición efectiva y contradicen el requisito de usar directamente el guard de referencia.
- Crear un nuevo guard compuesto: descartado por instrucción explícita y porque duplicaría responsabilidades corporativas.
- Validar sólo la presencia de headers: descartado porque no verifica firma ni vigencia del acceso.

### 2. Reducir AuditConsumerGuard a autorización local

`AuditConsumerGuard` dejará de inyectar o invocar `ProxyAuthGuard`. Sólo leerá `consumerId`, aplicará `LOGBOOK_ALLOWED_CONSUMERS` y construirá el principal técnico. Los handlers de Bitácora compondrán explícitamente `ProxyAuthGuard`, `UseEncryptionV2` y `AuditConsumerGuard`, y las pruebas de metadata y efectos comprobarán que una falla corporativa impide autorizar o ejecutar el caso de uso.

Esto mantiene una sola autenticación del token y evita que la autorización local se convierta en un sustituto del proxy.

**Alternativa considerada:** retirar la allowlist para copiar literalmente el controller de referencia. Se descarta porque el repositorio de referencia no modela el contrato adicional de consumidores de Bitácora y eliminarlo ampliaría permisos.

### 3. Eliminar sustituciones sintéticas de la composición productiva

`CatalogsModule` y `LogbookModule` no seleccionarán implementaciones sintéticas de `ProxyAuthGuard` o `KeysService` por `NODE_ENV`. Los providers vendrán de los módulos corporativos globales, como en la referencia.

Las pruebas que necesiten aislar una unidad usarán `overrideProvider` o dobles locales explícitos. Las pruebas de seguridad del guard real generarán un par RSA efímero en memoria y tokens sintéticos durante la ejecución; nunca persistirán llaves ni tokens. La integración de `x-id-acceso` usará un servidor o cliente HTTP controlado, sin depender de servicios corporativos reales.

**Alternativa considerada:** conservar la sustitución automática para simplificar HTTP tests. Se descarta porque permite que una suite verde no represente el comportamiento desplegado.

### 4. Preservar el contrato durante el cambio de decorator

Antes de retirar `UseCatalogEncryption`, `CorporateKeysGuard`, `CorporateProxyGuard` y el `ProxyGuard` local, las pruebas de caracterización fijarán:

- metadata de cifrado de cada handler;
- conversión del campo booleano `activo`;
- cifrado de los campos protegidos y no del envelope;
- códigos y detalles públicos `401/403`;
- rutas y casing legacy;
- cero invocaciones de casos de uso tras un rechazo.

Si `UseEncryptionV2` directo expone una incompatibilidad con el envelope, la adaptación se hará en DTOs, serializers o mappers de presentación, no mediante otro guard.

### 5. Bloquear exposición de secretos producida por dependencias

La versión instalada de `KeysService` construye mensajes que pueden contener el token, `x-id-acceso` o material de llaves. Antes de activar el flujo directo, el adaptador de logging deberá descartar o redactar esos mensajes en la frontera de salida. La prueba verificará la salida capturada con marcadores sintéticos, sin incluir valores reales.

No se modificarán archivos de `node_modules` ni se registrarán fixtures sensibles. Si la redacción no puede garantizarse desde la aplicación, la habilitación quedará bloqueada hasta usar una versión corporativa corregida.

### 6. Mantener configuración y errores corporativos

Se conservarán `PROXY_HEADER_NAME`, `PROXY_SECRET_KEY`, `SECURITY_HEADER_NAME`, URL/ruta del servicio de seguridad y llaves locales de descifrado. El filtro global seguirá traduciendo las excepciones corporativas al envelope `Portal-Divisas`; no se reemplazarán por errores Nest por defecto.

## Risks / Trade-offs

- **[El patrón directo cambia metadata y orden de guards]** → Probar metadata, orden de efectos y ausencia de ejecución del controller para cada rechazo.
- **[UseEncryptionV2 altera la transformación de Catálogos]** → Fijar paridad antes del cambio y adaptar sólo la presentación, nunca el guard.
- **[Bitácora empieza a depender del servicio de seguridad]** → Tratar fallas como rechazo sin bypass, medir latencia y conservar rollback de versión/routing.
- **[La librería corporativa ignora expiración del JWT]** → Mantener paridad con la referencia y escalar cualquier endurecimiento como cambio separado aprobado por Seguridad.
- **[La dependencia puede emitir logs sensibles]** → Redactar o bloquear esos mensajes y comprobarlo con marcadores sintéticos.
- **[Dobles de pruebas vuelven a ocultar la composición]** → Separar pruebas unitarias con overrides de pruebas de seguridad que usen providers reales.

## Migration Plan

1. Agregar caracterización de metadata, contrato HTTP, cifrado, errores y redacción.
2. Sustituir wrappers de Catálogos por `ProxyAuthGuard` y `UseEncryptionV2` directos; verificar las 14 operaciones legacy.
3. Separar autenticación y autorización en Bitácora y aplicar los decorators corporativos a sus tres handlers.
4. Retirar providers sintéticos automáticos y configurar overrides sólo en pruebas aisladas.
5. Ejecutar type-check, arquitectura, pruebas completas, contrato Bruno y pruebas gateway/parity cuando sus dependencias estén disponibles.
6. Desplegar gradualmente y observar tasas `401/403`, fallas del servicio de seguridad y latencia usando sólo metadatos correlacionables.

**Rollback:** revertir la versión o el routing al artefacto anterior. No hay migración de datos, cambio de esquema, dual-write ni backfill que revertir.
