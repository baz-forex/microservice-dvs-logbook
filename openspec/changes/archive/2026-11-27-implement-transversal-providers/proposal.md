# Proposal

## Why

El microservicio todavía resuelve respuestas exitosas, excepciones, serialización
y correlación mediante piezas locales que no siguen la composición transversal
del proyecto de referencia. Esto impide reutilizar el patrón corporativo de
providers y deja expuesto el riesgo de envelopes inconsistentes, doble
serialización o filtros registrados fuera del contenedor de NestJS.

## What Changes

- Registrar un filtro global mediante `APP_FILTER`, conservando el envelope,
  headers, códigos y sanitización del contrato `Portal-Divisas`.
- Registrar interceptores globales mediante `APP_INTERCEPTOR` para:
  - envolver respuestas exitosas con mensaje, folio y resultado;
  - serializar respuestas con las opciones de `class-transformer` del proyecto
    de referencia.
- Configurar middleware de correlación antes de procesar solicitudes y usar el
  identificador como folio de respuesta.
- Eliminar el doble envolvimiento de los controladores de catálogo, dejando que
  el interceptor global construya el envelope exitoso.
- Aplicar el nuevo envelope global también a `health` y `status`, manteniendo
  sus resultados `Ok` y `{}` respectivamente.
- Incorporar y exportar un servicio de cache local basado en `node-cache`,
  registrado por inyección de dependencias y sin introducir Redis u otra
  infraestructura distribuida.
- Agregar la configuración de serialización y la dependencia requerida.
- Añadir pruebas unitarias, de composición e HTTP para providers, envelopes,
  errores, serialización, correlación y cache.

## Capabilities

### New Capabilities

<!-- No se introduce una capacidad independiente; los providers modifican
     capacidades transversales ya existentes. -->

### Modified Capabilities

- `common-module-runtime`: amplía la composición transversal con providers
  globales, serialización, correlación y cache local reutilizable.
- `catalog-security-boundary`: mantiene el contrato Portal-Divisas al migrar el
  filtro y el envelope exitoso a providers globales registrados por NestJS.
- `service-health`: conserva las rutas y resultados básicos, pero sus respuestas
  exitosas pasan al envelope global de referencia.

## Impact

- Afecta `AppModule`, bootstrap, configuración, composición común y la
  presentación HTTP de catálogos.
- Cambia la forma interna en que se generan respuestas exitosas y excepciones,
  sin cambiar métodos, rutas, casing, autorización, cifrado ni las 14
  operaciones de catálogo.
- `health` y `status` cambiarán de respuestas crudas a respuestas con
  `mensaje`, `folio` y `resultado`.
- Agrega `node-cache` como dependencia de runtime.
- Requiere actualizar pruebas existentes y agregar cobertura específica para
  providers globales y expiración de cache.
- No modifica modelos de dominio, puertos, repositorios ni la selección de
  MongoDB, DocumentDB o memoria.
