# Prompt para integrar un microservicio consumidor con Coordinación de auditoría

**Estrategia y contrato:** **APROBADOS** el 10/12/2026. La habilitación de
consumidores continúa sujeta a allowlist, pruebas, routing y rollback.

Usa el siguiente prompt en la IA que trabajará sobre el repositorio de un
microservicio consumidor. Es genérico: no asume lenguaje, framework, base de
datos, dominio ni nombre de consumidor.

---

## Prompt

Actúa como ingeniero senior y analiza este microservicio para integrar sus

Con estas investigaciones y definiciones actúa como ingeniero senior para integrar
sus operaciones de escritura con el servicio `microservice-dvs-logbook`, usando la
capacidad de **Coordinación de auditoría**. Implementa la integración siguiendo
la arquitectura, convenciones, seguridad, pruebas y contratos existentes de
este repositorio consumidor.

### 1. Objetivo y ownership

- Este microservicio consumidor es dueño de sus datos y del cambio de negocio.
- Bitácora es dueña de `MonitoreoClientes.operacionesAuditoria` y
  `MonitoreoClientes.bitacoraPortalDivisas`.
- El consumidor **no** debe leer ni escribir directamente las bases de datos o
  colecciones de Bitácora, ni implementar una copia de su máquina de estados.
- El consumidor sí debe orquestar la preparación, el cambio de negocio, la
  confirmación/cancelación y la resolución de resultados inciertos.
- El endpoint de reconciliación no ejecuta ni reintenta el cambio de negocio:
  recibe el resultado que el consumidor verificó en su propia persistencia.

### 2. Primero inspecciona; después propone e implementa

1. Lee las instrucciones `AGENTS.md`, los documentos OpenSpec y la arquitectura
   del repositorio. Localiza los casos de uso de escritura, sus límites
   transaccionales, repositorios, manejo de errores, configuración HTTP,
   autenticación, logging, métricas y pruebas.
2. Lee la versión vigente de
   `/Users/phinder2024/Devs/BAZ/backend/divisas/microservice-dvs-logbook/docs/portal-divisas-configuraciones-bitacora-v1_0.yaml` y la guía del servicio
   Bitácora: `/Users/phinder2024/Devs/BAZ/backend/divisas/microservice-dvs-logbook/docs/bitacora-audit-technical-functional-spec.md`.
3. Confirma el contrato **del ambiente destino**: URL base, versión, headers
   corporativos, disponibilidad de la feature y esquema publicado. No inventes
   URLs, credenciales, nombres de headers configurables ni valores de
   configuración.
4. Antes de editar, presenta un plan con archivos, dependencias, riesgos y
   pruebas. No cambies datos productivos, esquemas, índices ni políticas
   operativas sin aprobación explícita.
5. No implementes todavía si el contrato publicado del ambiente difiere de este
   contrato (por ejemplo, nombres de propiedades). Reporta la diferencia y pide
   una decisión al owner en vez de adivinar o agregar aliases.

### 3. Contrato de Coordinación de auditoría

Rutas internas:

```text
POST /interno/eventos-de-auditoria/preparar
POST /interno/eventos-de-auditoria/confirmar
POST /interno/eventos-de-auditoria/cancelar
GET  /interno/eventos-de-auditoria/{claveIdempotencia}
POST /interno/eventos-de-auditoria/reconciliacion
```

Las rutas son relativas a la base URL/version configurada del servicio. Los
endpoints de coordinación usan autenticación/autorización de servicio a
servicio. Los headers requeridos documentados son `token`, `x-id-acceso` y
`x-id-consumidor`. Este último debe ser una identidad confiable inyectada por el
proxy, no un valor controlado por el body del consumidor. La correlación se
envía mediante el header contractual `x-id-correlacion` y no sustituye a la
clave de idempotencia. El runtime lee únicamente `x-id-correlacion`; si falta,
genera y propaga una correlación canónica. Este microservicio recibe solicitudes
directas y no implementa un gateway local. No pongas secretos en código, fixtures,
logs ni ejemplos.

En OpenAPI, `x-id-correlacion` es opcional y visible en las seis operaciones
internas, mientras que `token`, `x-id-acceso` y `x-id-consumidor` son
obligatorios. Esta metadata no se extiende a las rutas legacy de consulta.

El body no debe contener `idConsumidor`. Los DTOs de coordinación implementados
son:

- **Preparar**: `idOperacion`, `claveIdempotencia`, `idModulo`, `idUsuario`,
  `tipoAccion`, `descripcionAccion`; opcionales `datosAnteriores` y
  `datosActuales`.
- **Confirmar**: `claveIdempotencia`; `datosVerificados` es opcional para el
  DTO, pero el caso de uso requiere evidencia verificada al confirmar una
  operación pendiente.
- **Cancelar**: `claveIdempotencia`, `motivo`; opcional `datosVerificados`.
  Motivos permitidos: `CAMBIO_NO_APLICADO`, `DUPLICADO_SIN_CAMBIO`,
  `VALIDACION_NEGOCIO`.
- **Consultar**: sin body; la clave va URL-encoded en la ruta.
- **Reconciliar**: `claveIdempotencia`, `resultado`; opcional
  `datosVerificados`. No enviar `idOperacion`, `motivo` ni correlación en este
  body. Resultados aceptados: `APLICADO`, `NO_APLICADO`, `DESCONOCIDO`,
  `INCONSISTENTE`. No se aceptan aliases en inglés.

El YAML declara los mismos nombres y enums. Si el OpenAPI efectivamente
publicado en el ambiente destino no coincide, detén la integración y solicita
aclaración al owner antes de generar clientes o enviar tráfico.

### 4. Flujo recomendado por operación lógica

1. Determina la política funcional de auditoría para el caso de uso. No
   conviertas una operación obligatoria en degradable sin aprobación.
2. Genera una sola `claveIdempotencia` opaca por operación lógica y persístela
   en el journal/outbox del consumidor antes de la primera llamada. Los
   reintentos de la misma operación deben reutilizarla. No incluyas PII ni datos
   de negocio en la clave.
3. Persiste intención suficiente localmente para recuperar el proceso. El
   journal es opcional como mecanismo técnico, pero el consumidor debe poder
   comprobar el resultado real en su almacenamiento de negocio.
4. Llama a `preparar` **antes** de modificar el negocio. Continúa sólo si
   Bitácora confirmó la reserva (estado `PENDIENTE`). Conserva la clave y
   correlación.
5. Ejecuta el cambio exclusivamente en la persistencia propia del consumidor.
6. Si el cambio se aplicó, confirma usando la misma `claveIdempotencia` y
   evidencia mínima verificada. Considera completada la coordinación cuando
   Bitácora devuelva `CONFIRMADA` e `idBitacora`.
7. Si el cambio definitivamente no se aplicó, cancela con uno de los motivos
   permitidos. Una cancelación no crea evento histórico.
8. Si una llamada termina en timeout o respuesta ambigua:
   - no interpretes el timeout como éxito ni como fallo;
   - no generes una clave nueva y no hagas retry ciego;
   - consulta primero el estado central por la misma clave;
   - consulta la persistencia propia para saber si el cambio ocurrió;
   - repite sólo una transición compatible e idempotente.
9. Si todavía no se puede determinar el resultado, conserva localmente
   `REQUIERE_RECONCILIACION` y reporta `DESCONOCIDO` al endpoint sólo cuando el
   estado central permita esa transición (`PENDIENTE` o `EXPIRADA`; desde
   `REQUIERE_RECONCILIACION` es idempotente). Si está en otro estado, no fuerces
   la llamada: conserva evidencia y escala para decisión operativa. Mantén la
   operación pendiente de resolución y reintenta la **consulta/reconciliación**,
   no el cambio de negocio.
10. Si el estado central es `CONFIRMADA` pero el consumidor verifica
    `NO_APLICADO`, envía `NO_APLICADO`: la implementación marca la operación
    `INCONSISTENTE`. Envía `INCONSISTENTE` cuando la operación está en
    `REQUIERE_RECONCILIACION`. Abre o escala el incidente y conserva la evidencia
    localmente; no asumas que Bitácora persiste `datosVerificados` en todas las
    ramas. Nunca borres ni sobrescribas un evento histórico para ocultar la
    contradicción.

### 5. Semántica de resultados de reconciliación

El consumidor debe enviar el estado que pudo verificar; Bitácora aplica estas
transiciones:

| `resultado`     | Efecto principal en Bitácora                                                                                                                   |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `APLICADO`      | Confirma una operación `PENDIENTE` o `REQUIERE_RECONCILIACION` y crea un evento histórico único. Si ya está confirmada, devuelve el existente. |
| `NO_APLICADO`   | Cancela desde `PENDIENTE` o `REQUIERE_RECONCILIACION`. Si ya estaba confirmada, la marca inconsistente.                                        |
| `DESCONOCIDO`   | Lleva `PENDIENTE` o `EXPIRADA` a `REQUIERE_RECONCILIACION`; no confirma ni cancela.                                                            |
| `INCONSISTENTE` | Marca inconsistente desde `REQUIERE_RECONCILIACION`; desde estados incompatibles devuelve conflicto.                                           |

Estados técnicos de Bitácora:

```text
INICIADA
PENDIENTE
CONFIRMADA
CANCELADA
EXPIRADA
REQUIERE_RECONCILIACION
INCONSISTENTE
```

Los estados funcionales del cambio y motivos del historial también usan los
valores canónicos en español. El historial se agrega, no se reescribe.

### 6. Errores, resiliencia y seguridad

- Respeta el envelope `Portal-Divisas-Configuraciones-[xxxxxxx]` (`codigo`, `mensaje`, `folio` y campos
  opcionales); trata el status HTTP y el código como señales distintas.
- `400`: payload inválido o enum no soportado; no reintentar sin corregir la
  solicitud.
- `401/403`: fallo de autenticación/autorización; detener y alertar según la
  política del consumidor.
- `404`: la operación no existe para el consumidor autorizado; no asumir que
  existe bajo otra identidad.
- `409`: conflicto de idempotencia o transición; consulta el estado y no fuerces
  una transición.
- `410`: reserva expirada para las transiciones normales; consulta y usa el
  flujo de reconciliación aplicable.
- `503 AUDIT_SERVICE_UNAVAILABLE`: dependencia no disponible; reintento
  controlado sólo si se conoce que no hubo escritura. Si el resultado de una
  escritura es incierto, consulta primero.
- `503 AUDIT_RESULT_UNKNOWN`: resultado no concluyente; consulta por clave y
  reconcilia. Nunca devuelvas éxito definitivo en una operación de auditoría
  obligatoria mientras siga incierta.
- Usa límites/backoff configurados por el servicio consumidor y evita retry
  ciego. No asumas que los valores de timeout o agendas propuestos en documentos
  son habilitación operativa sin aprobación.
- Registra sólo metadatos correlacionables mínimos (correlación, operación
  normalizada, status, latencia, intento y estado). Nunca registres tokens,
  headers reales sensibles, cuerpos completos, credenciales, secretos o PII
  innecesaria.
- Minimiza `datosAnteriores`, `datosActuales` y `datosVerificados`; no los uses
  como copia de documentos completos del negocio.

### 7. Entregables y validación

Después del análisis, entrega:

1. matriz de operaciones consumidoras y su política de auditoría;
2. diseño del flujo normal, de cancelación, timeout, expiración y
   reconciliación;
3. lista de archivos/dependencias que planeas cambiar;
4. implementación compatible con la arquitectura existente, sin acceso directo
   a la persistencia de Bitácora;
5. pruebas para éxito, cancelación, idempotencia, autenticación/autorización,
   fallas antes y después de cada escritura, timeout con consulta por clave,
   resultado desconocido, inconsistencia y redacción de logs;
6. comandos ejecutados y resultados; riesgos, decisiones pendientes y
   procedimiento de rollback.

No marques como completa una operación de auditoría obligatoria hasta obtener
confirmación concluyente. No inventes contratos, propiedades, estados, códigos,
headers, configuración ni respuestas. Si la implementación real del ambiente
contradice este documento, detén el cambio y reporta la evidencia concreta.
