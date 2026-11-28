# Diseño

## Contexto

Actualmente, el servicio protege `CatalogsController` con `CorporateProxyGuard`, usa un pipe de validación de Nest configurado directamente y formatea las respuestas mediante `common/response.ts` y `HttpExceptionFilter`. Todavía no agrega el decorador de cifrado corporativo a los handlers de catálogos. El servicio de referencia separa la autenticación del proxy, la obtención de llaves, la interceptación de cifrado, la traducción de errores de validación, el envoltorio de respuestas y la serialización.

El modelo Java legacy de catálogos acepta `id`/`_id`, `descripcion` y `activo` tanto para el registro de divisas como para la actualización de estado. Sin embargo, la implementación legacy de registro persiste una divisa nueva como inactiva y solo la activa mediante la operación de actualización.

## Objetivos / Fuera de alcance

**Objetivos:**

- Reproducir el pipeline de validación de referencia y conservar detalles de validación accionables.
- Mantener todos los handlers de catálogos protegidos por el token de proxy y el identificador de acceso configurados.
- Agregar el flujo corporativo de cifrado/key-guard a las entradas y salidas protegidas de catálogos.
- Conservar los códigos, mensajes, headers y envelope de respuesta existentes de `Portal-Divisas`.
- Aceptar el payload legacy de registro de divisas, incluido el booleano `activo`, conservando el estado inicial inactivo.
- Agregar pruebas que comprueben el comportamiento en los límites de DTO, filtro, controlador y contrato.

**Fuera de alcance:**

- Cambiar las rutas de catálogos, los verbos HTTP o el prefijo de códigos de `Portal-Divisas`.
- Hacer que el registro respete `activo: true`; el comportamiento legacy inicia intencionalmente las divisas nuevas como inactivas.
- Reemplazar el proxy corporativo o implementar un nuevo emisor de tokens.
- Migrar otros endpoints de catálogos o endpoints TEF no relacionados.

## Decisiones

### Usar el pipeline de validación de referencia, adaptado al contrato Portal-Divisas

El bootstrap usará las opciones de validación de referencia, incluyendo whitelist estricto, rechazo de valores desconocidos, transformación y una fábrica de excepciones personalizada. La fábrica de excepciones traducirá las restricciones de validación a detalles por campo antes de entregarlos al contrato de respuesta existente del servicio.

El mensaje público seguirá siendo el mensaje estable `Petición no válida.`. Los detalles de validación permanecerán en la propiedad existente `detalles` para no cambiar a los consumidores ni fixtures actuales de Portal-Divisas.

**Alternativa considerada:** devolver directamente el arreglo de validación predeterminado de Nest. Se rechaza porque expone errores con formato del framework y no coincide con el comportamiento de detalles traducidos de la referencia.

### Conservar los detalles en el filtro global de excepciones

El filtro de excepciones distinguirá el mensaje público genérico de los detalles asociados a la excepción. Para errores de validación conservará todos los detalles traducidos por campo en lugar de reemplazarlos por un único detalle genérico. Las excepciones no controladas seguirán sanitizándose.

**Alternativa considerada:** exponer el mensaje crudo de la excepción. Se rechaza porque puede filtrar detalles de implementación y difiere del comportamiento de referencia.

### Aplicar el cifrado en la frontera de los handlers de catálogos

Los handlers de catálogos usarán el patrón corporativo `UseEncryptionV2`. La implementación definirá clases de valores para cifrado/descifrado específicas de catálogos únicamente para los campos cubiertos por el contrato de seguridad aprobado, usando el mismo contexto de llaves de solicitud proporcionado por `KeysGuard` que usa el servicio de referencia. `CorporateProxyGuard` seguirá siendo responsable de la autenticación del proxy y de la presencia del header de acceso; el decorador de cifrado seguirá siendo responsable de obtener las llaves y transformar la solicitud/respuesta.

El adaptador de respuestas de Portal-Divisas producirá el envelope de respuesta, y el cifrado se aplicará a los valores protegidos dentro del resultado en lugar de reemplazar los metadatos del envelope o los headers de estado.

**Alternativa considerada:** registrar el cifrado globalmente para todas las respuestas. Se rechaza porque cifraría las rutas de health/error y podría procesar dos veces handlers que no usan el contrato corporativo de catálogos.

### Mantener la interceptación de respuestas compatible en lugar de copiar literalmente el envelope de referencia

El proyecto de referencia tiene interceptores globales de respuesta y serialización, pero su prefijo y envelope de respuesta difieren de los de este servicio. La implementación reutilizará la separación de responsabilidades cuando sea útil, conservará el adaptador explícito de `Portal-Divisas` y evitará envelopes de respuesta anidados.

**Alternativa considerada:** agregar sin cambios el `ResponseInterceptor` de referencia. Se rechaza porque eliminaría o sobrescribiría `codigo` y usaría el identificador de servicio incorrecto.

### Aceptar `activo`, pero conservar la semántica de registro legacy

`CreateCurrencyDto` declarará y validará `activo` como booleano. La entrada de aplicación transportará la propiedad aceptada a través de la frontera, pero la fábrica de divisas y la ruta de persistencia seguirán construyendo una divisa nueva con `activo: false`. El DTO y caso de uso de actualización permanecerán como la única ruta para cambiar el estado persistido.

**Alternativa considerada:** eliminar `activo` del contrato de registro porque la persistencia ignora su valor. Se rechaza porque el DTO Java legacy, el documento OpenAPI y el consumidor Bruno envían la propiedad; rechazarla rompe la compatibilidad.

### Probar tanto la compatibilidad como el comportamiento de seguridad

Las pruebas cubrirán:

- propiedades desconocidas y tipos inválidos que devuelvan 400 con detalles traducidos;
- headers de token/acceso faltantes que devuelvan 401/403 sin invocar casos de uso;
- metadatos válidos del decorador de cifrado y límites de integración de solicitudes/respuestas protegidas;
- registro con `activo: true` que persista la divisa como inactiva;
- `activo` inválido rechazado antes de revisar duplicados o escribir;
- actualización que cambie únicamente el estado activo.

## Riesgos / Compensaciones

- [Riesgo] El servicio corporativo de llaves no está disponible en pruebas locales. -> Mantener las pruebas unitarias independientes con límites de llave/cifrado simulados y agregar una prueba de contrato de integración con fixtures de llaves sintéticas, sin secretos reales.
- [Riesgo] Cifrar campos incorrectos de catálogos puede romper consumidores. -> Definir explícitamente el mapeo de campos a partir del contrato de referencia aprobado y comprobar los campos cifrados/descifrados en pruebas enfocadas.
- [Riesgo] Agregar un interceptor global con estilo de referencia podría envolver respuestas dos veces. -> Mantener el adaptador de respuestas de Portal-Divisas como único dueño del envelope y probar la forma serializada.
- [Riesgo] Los clientes actuales podrían depender del detalle genérico de validación. -> Conservar el mensaje público genérico y agregar únicamente los detalles específicos esperados por el comportamiento de referencia.
- [Riesgo] Un cliente podría asumir que `activo: true` activa una divisa nueva. -> Documentar y probar la regla legacy: el registro siempre comienza inactivo y el cambio de estado usa PUT.

## Plan de migración

1. Agregar el comportamiento de validación y detalles de error alineado con la referencia detrás del contrato de respuesta existente de Portal-Divisas.
2. Agregar metadatos/decoradores de cifrado de catálogos y pruebas de integración con valores sintéticos.
3. Agregar `activo` al DTO de registro y a los fixtures contractuales.
4. Ejecutar las validaciones unitarias, HTTP, contractuales y de arquitectura.
5. Desplegar usando los headers de proxy y la configuración de cifrado corporativa existentes.
6. Revertir el cambio si fallan los consumidores cifrados o las comprobaciones de forma de respuesta; las escrituras de base de datos siguen siendo compatibles porque el registro conserva el estado inicial inactivo.
