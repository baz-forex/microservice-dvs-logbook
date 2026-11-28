# Design

## Context

El servicio ya depende de `@gs/health`, `@gs/proxy`, `@gs/crypto`, `@nestjs/axios` y `@nestjs/mongoose`, pero `AppModule` registra directamente `HealthModule`, `CatalogsModule` importa proxy/crypto y existe un `HealthController` local. La persistencia actual usa `MongoClient` para MongoDB y la conexión Mongoose creada por `@gs/documentdb` para DocumentDB. El contrato de catálogos y sus 14 operaciones deben permanecer sin cambios funcionales.

## Goals / Non-Goals

**Goals:**

- Alinear la composición transversal con el `CommonModule` del proyecto de referencia.
- Exponer health y status con prefijo y versionado URI consistentes.
- Mantener proxy, crypto, validación, envelopes y casing legacy.
- Conservar la selección exclusiva de MongoDB, DocumentDB o memoria.
- Mantener las dependencias dirigidas hacia el dominio mediante puertos y adaptadores.
- Verificar la composición y los contratos mediante pruebas automatizadas.

**Non-Goals:**

- No crear nuevos endpoints de negocio ni rutas TEF.
- No convertir el repositorio Mongo basado en `MongoClient` a Mongoose en este cambio.
- No mover esquemas o documentos de persistencia al módulo común.
- No implementar readiness real de MongoDB, DocumentDB, SQS o APIs externas.
- No introducir secretos, credenciales o tokens en código, fixtures o documentación.

## Decisions

### Módulo común global

Se creará `src/modules/common/common.module.ts` con `@Global()` e importará `HttpModule`, `HealthModule`, `ProxyModule`, `CryptoModule` y `MongooseModule.forFeature([])`. Exportará únicamente las cuatro integraciones consumibles por otros módulos, sin controladores ni providers de negocio.

Se elegirá esta forma porque coincide con la guía y evita que cada módulo funcional registre sus propias integraciones. La alternativa de mantener imports directos en `CatalogsModule` se descarta por duplicar la composición y apartarse del proyecto de referencia.

### Bootstrap y versionado

`main.ts` habilitará `VersioningType.URI` y usará `MICROSERVICE_PREFIX` como prefijo global, dejando que Nest agregue `v<MICROSERVICE_VERSION>`. La configuración conservará una ruta derivada para logs, Swagger y pruebas, pero no confundirá el prefijo base con la versión.

El Swagger se montará bajo el prefijo y versión resultantes. Se conservarán los esquemas de seguridad configurables y la documentación de las 14 operaciones de catálogo.

### Health corporativo

Se eliminará el controlador local de health y se conservará únicamente `HealthModule` desde `CommonModule`. La aplicación expondrá `/health` y `/status`; `/readiness` no se mantendrá como alias porque el paquete corporativo no implementa readiness real.

No se agregará un guard de catálogo a health/status. La semántica de `@gs/health@0.1.1` se documentará y probará como health básico, no como verificación de dependencias.

### Configuración

La configuración existente seguirá siendo la frontera de compatibilidad para `AppConfig`, selección de persistencia, headers y colecciones. Se alineará con la carga global de configuración del proyecto de referencia y se asegurarán `PROXY_HEADER_NAME` y `SECURITY_HEADER_NAME` antes de inicializar los módulos corporativos.

La validación será sensible al entorno: las pruebas y `USE_IN_MEMORY=true` no exigirán configuración de servicios externos, mientras que MongoDB y DocumentDB exigirán únicamente sus variables activas. Los valores de secretos se validarán sin registrarlos.

### Proxy y crypto

`CatalogsModule` dejará de importar directamente `ProxyModule` y `CryptoModule`, pero conservará `CorporateProxyGuard`, `CatalogEncryptionInterceptor` y el provider de llaves sintéticas para pruebas. El guard seguirá delegando la validación productiva en `ProxyAuthGuard` y mantendrá la separación 401/403 del contrato actual.

La alternativa de sustituir el guard corporativo por `ProxyGuard` se descarta porque cambiaría el flujo de autenticación y no está respaldada por el contrato actual. La adaptación de cifrado para booleanos permanecerá en presentation.

### HTTP y límites DDD

`HttpService` quedará disponible para futuros adaptadores de infraestructura. No se introducirán llamadas externas nuevas en los casos de uso actuales. Cualquier cliente de API deberá implementar un puerto y traducir respuestas externas antes de entregarlas a application o domain.

La alternativa de inyectar `HttpService` en casos de uso se descarta por violar la dirección `presentation -> application -> domain <- infrastructure`.

### Mongoose y persistencia

`MongooseModule.forFeature([])` será únicamente un punto común de extensión. MongoDB conservará su repositorio basado en `MongoClient`; DocumentDB conservará `DocumentDBModule.forRootAsync()` y su `Connection` Mongoose; memoria seguirá sin conexiones externas.

Esta decisión evita abrir una segunda conexión Mongoose para MongoDB y evita una migración de consultas nativas que no es necesaria para cumplir el objetivo. Los modelos futuros deberán registrarse en su bounded context y mapearse explícitamente al dominio.

## Risks / Trade-offs

- **[Cambio de ruta `/readiness`]** → Actualizar smoke tests y documentación; comunicar que health/status son básicos y no readiness.
- **[Cambio en la forma de combinar prefijo y versión]** → Probar las 14 rutas, Swagger y contrato Bruno con `MICROSERVICE_PREFIX` y `MICROSERVICE_VERSION`.
- **[Configuración corporativa ausente en entornos locales]** → Mantener defaults seguros para pruebas en memoria y validar únicamente el motor activo.
- **[Providers globales duplicados o resolución inesperada]** → Eliminar imports redundantes de proxy/crypto en `CatalogsModule` y agregar una prueba de composición.
- **[Diferencia entre headers documentados y configurados]** → Usar la configuración efectiva para Swagger y conservar redacción de valores sensibles.
- **[Disponibilidad de paquetes privados]** → No cambiar versiones; validar con el lockfile existente y ejecutar instalación únicamente mediante `downloadeps.sh` si fuera necesaria.
- **[Health interpretado como readiness]** → Mantener explícita la limitación en la especificación, documentación y pruebas.

## Migration Plan

1. Crear `CommonModule` e integrarlo en `AppModule`.
2. Alinear configuración global, prefijo, versionado y Swagger.
3. Retirar el controlador local y validar health/status.
4. Quitar imports redundantes de proxy/crypto del módulo funcional.
5. Mantener sin cambios los adaptadores de persistencia y verificar las tres modalidades de almacenamiento.
6. Ejecutar type-check, arquitectura, suite completa, build y pruebas de contrato disponibles.

El rollback consiste en retirar `CommonModule`, restaurar el registro del controlador local y volver al bootstrap anterior. No requiere migración ni rollback de datos.

## Open Questions

No hay decisiones pendientes que cambien el alcance, el contrato o la estrategia definida.
