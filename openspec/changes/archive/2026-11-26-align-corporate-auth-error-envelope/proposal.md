# Proposal

## Why

Las excepciones de autenticación y consulta de llaves emitidas por `@gs/proxy` y `@gs/crypto` actualmente conservan parte de su detalle, pero el filtro local las transforma al envelope `Portal-Divisas` con código y propiedad distintos a los del servicio de referencia. Esto impide que consumidores y herramientas operativas reconozcan los mensajes originales para llaves vencidas, inexistentes o inválidas.

## What Changes

- **BREAKING** Alinear los errores HTTP `401` derivados de autenticación del proxy o consulta de llaves con el envelope corporativo de referencia.
- Generar el código con el prefijo fijo `Portal-Divisas-Configuraciones-Catalogos` y el patrón `<status>.<prefijo>.<status><status>`.
- Generar el folio mediante un nuevo `Types.ObjectId()` por respuesta.
- Publicar `x-codigo`, `x-mensaje`, `x-folio`, `x-info` y `x-detalle`, además del mismo contrato en el body.
- Usar la propiedad singular `detalle` y conservar sin traducir los mensajes originales de `@gs/proxy` y `@gs/crypto`.
- Evitar que `CorporateProxyGuard` sustituya los errores que deben producir `ProxyAuthGuard` o `KeysGuard`.
- Mantener la lógica de autenticación, cifrado y errores fuera del dominio y de los casos de uso.
- Mantener los envelopes y códigos de las respuestas exitosas y de negocio que no correspondan a estos errores corporativos.

## Capabilities

### New Capabilities

<!-- No se introduce una capacidad nueva; se modifica la frontera de seguridad existente. -->

### Modified Capabilities

- `catalog-security-boundary`: los errores corporativos `401` deben conservar sus mensajes originales y adoptar el envelope de referencia; el flujo de guardas no debe convertir una falla de llaves en un `403` local.

## Impact

- **Código:** filtro HTTP, parser/envelope de error, `CorporateProxyGuard` y pruebas HTTP/seguridad.
- **API:** cambia el envelope observable de los `401` corporativos a `Portal-Divisas-Configuraciones-Catalogos`; los errores de negocio y respuestas exitosas permanecen sin cambio.
- **Dependencias:** se conservan `@gs/proxy`, `@gs/crypto` y `@gs/errors` en `0.1.1`; no se agregan dependencias.
- **Seguridad:** no se expondrán tokens, llaves, headers sensibles ni errores internos de red; únicamente se conservarán los detalles públicos emitidos por los paquetes corporativos.
