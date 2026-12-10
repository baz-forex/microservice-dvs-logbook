# Diseño

## Contexto

Consulta `proposal.md` para la motivación y `specs/logbook-audit/spec.md` para
los requisitos observables. Actualmente, el dominio de coordinación usa
literales en inglés para sus estados y varios motivos de transición. El mapper
de respuestas traduce los estados al español, mientras que el mapper de
persistencia escribe directamente los valores del dominio. El contrato de
cancelación ya documenta motivos en español, por lo que las constantes del
runtime y el contrato público no están completamente alineados.

## Objetivos / Fuera de alcance

**Objetivos:**

- Usar los mismos valores de estado en español en el dominio de coordinación,
  el runtime, los documentos persistidos, el historial de transiciones, las
  respuestas y la documentación de la API.
- Usar valores de reconciliación en español en el contrato HTTP, DTO, validación
  y casos de uso.
- Persistir motivos de transición controlados en español, en lugar de literales
  en inglés propios de la implementación.
- Mantener estricta la lectura de persistencia: el usuario eliminará los
  registros sintéticos con valores en inglés antes de aplicar este cambio.

**Fuera de alcance:**

- No renombrar identificadores internos de TypeScript, clases ni propiedades
  cuyo nombre en inglés no sea en sí un valor de estado o motivo.
- No traducir los códigos de error, las acciones de auditoría, los nombres de
  propiedades ni los datos arbitrarios del negocio.
- No agregar un mapper de compatibilidad, migración, backfill ni limpieza de
  datos productivos.
- No modificar el cambio OpenSpec `add-transactional-audit-coordination`.

## Decisiones

### 1. Usar valores en español como representación canónica del dominio

Sustituir los literales en inglés de los tipos de estado de coordinación y
estado del cambio, el grafo de transiciones, los casos de uso, las pruebas y
los fixtures por:

```text
estadoAuditoria:
INICIADA, PENDIENTE, CONFIRMADA, CANCELADA, EXPIRADA,
REQUIERE_RECONCILIACION, INCONSISTENTE

estadoCambio:
CAMBIO_PENDIENTE, CAMBIO_CONFIRMADO, CAMBIO_CANCELADO
```

El mapper de respuestas debe pasar estos valores canónicos directamente, en
lugar de mantener una segunda tabla de traducción de inglés a español. Así se
evita que diverjan los valores del runtime, la persistencia y la respuesta HTTP.

**Alternativa considerada:** conservar los valores en inglés internamente y
traducirlos en cada frontera. Se descarta porque no cumpliría el requisito de
que la administración de estados en runtime también sea en español y
mantendría representaciones duplicadas.

### 2. Estandarizar en español los motivos de transición persistidos

Usar valores controlados en español para los motivos de transición:

| Valor actual en runtime | Valor canónico |
| --- | --- |
| `RESERVATION_CREATED` | `RESERVA_CREADA` |
| `CHANGE_APPLIED` | `CAMBIO_APLICADO` |
| `CHANGE_NOT_APPLIED` | `CAMBIO_NO_APLICADO` |
| `DUPLICATE_WITHOUT_CHANGE` | `DUPLICADO_SIN_CAMBIO` |
| `BUSINESS_VALIDATION` | `VALIDACION_NEGOCIO` |
| `RESERVATION_EXPIRED` | `RESERVA_EXPIRADA` |
| `RESULT_UNKNOWN` | `RESULTADO_DESCONOCIDO` |
| `INCONSISTENT_RESULT` | `RESULTADO_INCONSISTENTE` |

Conservar el nombre de la propiedad `motivo`. Los contratos de reconciliación
y cancelación, la validación de DTOs, los ejemplos de respuesta y la
persistencia deben coincidir en los valores aceptados en español. No persistir
literales arbitrarios de motivos en inglés.

**Alternativa considerada:** traducir únicamente los motivos recibidos en las
solicitudes de cancelación. Se descarta porque otras transiciones generan sus
motivos internamente y dejarían valores en inglés en el historial persistido.

### 3. Usar resultados de reconciliación en español en la API

El enum de entrada de reconciliación acepta únicamente:

| Valor anterior | Valor canónico |
| --- | --- |
| `APPLIED` | `APLICADO` |
| `NOT_APPLIED` | `NO_APLICADO` |
| `UNKNOWN` | `DESCONOCIDO` |
| `INCONSISTENT` | `INCONSISTENTE` |

Aplicar estos valores en el tipo de dominio, el DTO, la validación y las ramas
del caso de uso que seleccionan la transición. El contrato YAML y el esquema
Swagger deben mostrar el mismo conjunto. No aceptar los valores ingleses como
aliases; los consumidores deben actualizarse antes de desplegar el cambio.
Los nombres de propiedades, incluido `resultado` en el DTO, no cambian. La
diferencia existente entre ese nombre y `resultadoReconciliacion` en el YAML
queda fuera de este cambio.

**Alternativa considerada:** aceptar ambos idiomas durante una ventana de
compatibilidad. Se descarta porque mantendría dos vocabularios válidos en el
contrato y contradiría la regla de usar español de México.

### 4. Persistir y validar los valores canónicos sin traducción legacy

El mapper de persistencia escribirá directamente los valores canónicos del
dominio y aceptará únicamente valores en español soportados al reconstruir
documentos. Los filtros compare-and-set y las verificaciones del estado
esperado en los repositorios en memoria, MongoDB y DocumentDB deben usar los
mismos valores canónicos. Este cambio supone que el usuario eliminará los
registros sintéticos de prueba en inglés antes de la implementación; no incluye
migración ni lectura dual.

**Alternativa considerada:** aceptar ambos idiomas al leer y normalizar los
valores en inglés. Se descarta porque esos registros son sintéticos y serán
eliminados; además, mantener dos representaciones debilitaría la regla de un
solo idioma.

### 5. Conservar los nombres de campos de la API y los enums no relacionados

Conservar los nombres contractuales de las propiedades, como `estadoAuditoria`,
`estadoCambio`, `estadoAnterior`, `estadoNuevo`, `motivo` y `resultado`. Las
acciones de auditoría, los códigos de error y el contenido de las instantáneas
del negocio permanecen sin cambios en este alcance.

## Riesgos y compensaciones

- **[Riesgo]** Cualquier literal de estado o motivo en inglés que permanezca
  puede romper una transición, consulta o ciclo de persistencia y restauración.
  → **Mitigación:** actualizar en un solo cambio todos los productores,
  restricciones de transición, filtros compare-and-set de repositorios,
  mappers, fixtures y pruebas; buscar los literales obsoletos.
- **[Riesgo]** Un registro sintético en inglés que no se elimine fallará al
  restaurarse mediante la validación estricta.
  → **Mitigación:** el usuario eliminará esos registros antes de implementar;
  verificar que la persistencia de pruebas esté limpia sin agregar lógica de
  limpieza productiva.
- **[Riesgo]** Los enums públicos de motivos podrían diferir entre los ejemplos
  existentes y el runtime.
  → **Mitigación:** alinear la validación de DTOs, documentación de API,
  manuales operativos y ejemplos de respuestas e historial con los valores
  canónicos.
- **[Riesgo]** Consumidores que aún envíen resultados de reconciliación en
  inglés recibirán una respuesta de validación no satisfactoria.
  → **Mitigación:** actualizar el contrato, el ejemplo Swagger y las pruebas de
  consumidores antes del despliegue; no habilitar aliases ni lectura dual.

## Plan de implementación y reversión

1. Antes de la implementación, el usuario elimina los registros sintéticos de
   prueba que contienen valores en inglés. Este cambio no borra ni reescribe
   documentos de la base de datos.
2. Actualizar los valores canónicos del dominio, los resultados de
   reconciliación, las reglas de transición, los casos de uso, mappers, filtros
   de repositorio y fixtures.
3. Alinear los contratos de API y la documentación operativa, y coordinar el
   cambio de los tokens de reconciliación con sus consumidores; después ejecutar
   pruebas unitarias, de ciclo de persistencia/restauración, HTTP, arquitectura
   y validación contractual.
4. Revertir el cambio de código y documentación solo si aún no se han escrito
   registros con los nuevos valores. No transformar datos durante la reversión.
