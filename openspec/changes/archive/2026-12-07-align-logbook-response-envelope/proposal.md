# Proposal

## Why

El envelope HTTP de Bitácora todavía genera códigos `Portal-Divisas-Configuraciones-Bitacora` con el
formato legacy y expone `codigo` en respuestas exitosas. Esto no cumple las
normas corporativas de APIGEE ni el patrón observable del repositorio de
referencia `/Users/phinder2024/Devs/BAZ/backend/TDM_COINPRO/microservice-tdm-superviser`.

## What Changes

- **BREAKING** Cambiar el prefijo de códigos de Bitácora a
  `Portal-Divisas-Configuraciones-Bitacora`.
- **BREAKING** Generar códigos no `2xx` con el patrón
  `<status>.Portal-Divisas-Configuraciones-Bitacora.<status><status>`.
- **BREAKING** Omitir la propiedad JSON `codigo` en todas las respuestas `2xx`,
  incluyendo la respuesta `201` del registro interno.
- **BREAKING** Usar `detalle` en singular en el envelope de errores, como exige
  APIGEE, conservando el valor como arreglo de mensajes y el header `x-detalle`.
- Alinear `info`, `x-codigo` y los demás headers derivados con el mismo código
  corporativo.
- Actualizar el reconocimiento de envelopes exitosos para que no se aniden
  cuando no contienen `codigo`.
- Actualizar pruebas, fixtures y documentación contractual sin modificar rutas,
  reglas de negocio, persistencia, cifrado ni datos.

## Capabilities

### New Capabilities

<!-- No se introduce una capability nueva; se modifica el contrato transversal
     de capabilities existentes. -->

### Modified Capabilities

- `logbook-audit`: actualiza el envelope de consultas y errores de Bitácora.
- `corporate-request-security`: actualiza los códigos y campos públicos de los
  rechazos corporativos.
- `logbook-internal-audit-registration`: actualiza el envelope de respuestas
  `201` y errores del endpoint interno.

## Impact

- Código transversal de respuestas, interceptor y filtro global de excepciones.
- Envelope corporativo de autenticación `401`.
- Controlador HTTP de Bitácora y respuestas `200`/`201`.
- Pruebas unitarias, HTTP y de contrato.
- Especificaciones OpenSpec y documentación del contrato.
- No se modificará el repositorio de referencia ni sus cambios de trabajo
  existentes.
