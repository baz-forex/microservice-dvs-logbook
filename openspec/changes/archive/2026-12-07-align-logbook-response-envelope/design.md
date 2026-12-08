# Design

## Context

El servicio concentra la construcción del envelope en
`src/common/response.ts`, traduce excepciones en
`src/common/all-exceptions.filter.ts` y envuelve respuestas exitosas mediante
`src/common/response.interceptor.ts`. Actualmente `codigo` es obligatorio,
las respuestas exitosas generan `200.Portal-Divisas-Configuraciones-Bitacora.200`, los errores usan el
prefijo legacy y el campo público de detalle se llama `detalles`.

El repositorio de referencia
`/Users/phinder2024/Devs/BAZ/backend/TDM_COINPRO/microservice-tdm-superviser`
señala el patrón corporativo: el parser de errores construye
`<status>.<prefix>.<status><status>` y el interceptor de éxito entrega
`mensaje`, `folio` y `resultado` sin `codigo`. APIGEE exige además `detalle`
en singular. El repositorio de referencia no será modificado.

## Goals / Non-Goals

**Goals:**

- Emitir el contrato público de Bitácora con el prefijo
  `Portal-Divisas-Configuraciones-Bitacora`.
- Omitir `codigo` en todo body JSON exitoso `2xx`, incluido HTTP 201.
- Emitir `codigo`, `info`, `x-codigo` y `x-info` consistentes para errores no
  `2xx`, con el status duplicado en el código.
- Usar `detalle` singular en respuestas y `x-detalle`, conservando la lista de
  mensajes seguros existente.
- Mantener intactos rutas, status HTTP, reglas de negocio, persistencia,
  autenticación, autorización, cifrado y correlación.

**Non-Goals:**

- No cambiar la propiedad `resultado` ni el contenido funcional de los eventos.
- No introducir respuestas HTTP 202 o 204 donde actualmente no existen.
- No cambiar el esquema de MongoDB, índices, datos ni ownership.
- No modificar Catálogos ni el repositorio TDM_COINPRO de referencia.
- No registrar tokens, headers, secretos, llaves ni PII en pruebas o logs.

## Decisions

### Centralizar el prefijo y el formato de código

Se definirá una constante de presentación compartida para
`Portal-Divisas-Configuraciones-Bitacora`. El generador de respuestas conservará
el mapeo semántico existente de errores a status HTTP y construirá el código
con el status resuelto:

```text
<status>.Portal-Divisas-Configuraciones-Bitacora.<status><status>
```

La misma cadena alimentará `info`, `x-codigo` y `x-info` en errores. Esto evita
que cada excepción o guard mantenga una variante del contrato.

Alternativa descartada: reemplazar textos de forma independiente en cada
controlador. Aumentaría el riesgo de divergencias entre body, headers y
errores corporativos.

### Separar envelopes exitosos y de error

`ApiResponse.codigo` será opcional y `response('OK', ...)` no lo agregará al
objeto. Para códigos no `2xx`, el generador sí lo incluirá junto con `info`.
`detalle` sustituirá a `detalles` como propiedad pública, manteniendo el
arreglo sanitizado de mensajes para conservar el límite y la redacción actual.

El filtro global seguirá siendo responsable de errores y el interceptor sólo
de respuestas exitosas. Los headers `x-codigo`, `x-info` y `x-detalle` se
mantendrán para errores; no se agregarán headers de código a respuestas
exitosas sólo porque el body omita la propiedad.

Alternativa descartada: emitir `codigo: undefined`. La propiedad debe estar
ausente en el JSON serializado, no presente con valor indefinido.

### Reconocer envelopes exitosos sin `codigo`

El interceptor debe reconocer un envelope ya construido mediante sus campos
estructurales `mensaje` y `folio`, aceptando `codigo` sólo cuando exista. Así,
la consulta que ya devuelve `response('OK')` no será envuelta por segunda vez
cuando `codigo` desaparezca. Las respuestas crudas de controladores, incluido
el resultado `{ id }` del registro interno, continuarán recibiendo el envelope
exitoso una sola vez.

Alternativa descartada: eliminar todos los usos explícitos de `response('OK')`
de los controladores. Eso mezclaría la responsabilidad de mapeo HTTP con la
presentación y ampliaría innecesariamente el cambio.

### Mantener el error corporativo 401 dentro del mismo contrato

El envelope especial de autenticación corporativa conservará su mensaje,
sanitización y propiedad `detalle`, pero actualizará su código, URL `info` y
headers al prefijo de Bitácora. La autenticación y autorización seguirán
siendo responsabilidades separadas; el cambio sólo afecta la representación
pública.

Alternativa descartada: convertir el error corporativo 401 en el error genérico
del filtro. Se perdería el mensaje y el detalle público requerido por APIGEE.

### Verificar contra el repositorio de referencia sin acoplamiento

Las pruebas de contrato de Bitácora verificarán el patrón observado en
TDM_COINPRO, pero no importarán código ni configuración de ese repositorio.
Los valores de fixtures serán sintéticos y no contendrán credenciales,
headers reales o PII.

## Risks / Trade-offs

- **[Risk]** Consumidores que esperan `codigo` en respuestas `200` o `201`
  pueden fallar. -> **Mitigation:** actualizar pruebas de contrato, documentar
  explícitamente la ausencia en `2xx` y desplegar con validación de consumidores.
- **[Risk]** Cambiar `detalles` a `detalle` rompe clientes que deserializan el
  nombre legacy. -> **Mitigation:** validar el envelope contra APIGEE y la
  referencia corporativa antes del cutover; no mantener dos propiedades en la
  misma respuesta.
- **[Risk]** El interceptor podría envolver dos veces un envelope sin `codigo`.
  -> **Mitigation:** agregar cobertura unitaria de detección de envelopes y
  pruebas HTTP de consultas y registro `201`.
- **[Risk]** Un código o URL puede conservar accidentalmente el prefijo legacy.
  -> **Mitigation:** centralizar la construcción y probar todos los statuses
  públicos `400/401/403/404/409/500/503`.
- **[Risk]** La comparación de paridad con Java detectará diferencias
  intencionales de envelope. -> **Mitigation:** clasificar la divergencia como
  cambio contractual aprobado y conservar rollback por routing.

## Migration Plan

1. Actualizar el generador transversal, el filtro corporativo y el interceptor
   detrás de pruebas unitarias.
2. Actualizar pruebas HTTP/contract, fixtures sintéticos y documentación de
   Bitácora para `codigo`, `detalle`, `info` y headers.
3. Ejecutar `pnpm lint`, `pnpm architecture` y `pnpm test`; después ejecutar
   `pnpm build` y las pruebas de contrato aplicables.
4. Validar en entorno controlado respuestas `200`, `201`, `400`, `401`, `403`,
   `404`, `409`, `500` y `503`, además de ausencia de secretos y PII.
5. Desplegar gradualmente y observar status, envelope, latencia, correlación y
   diferencias de consumidores.
6. Si un gate contractual o de seguridad falla, regresar el routing a la
   versión anterior; no revertir datos ni modificar persistencia.
