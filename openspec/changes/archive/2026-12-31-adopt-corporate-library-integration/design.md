# Design

## Context

Ver `proposal.md`. Evidencia local del 2026-12-22:

- `src/main.ts` contiene un cambio previo y conecta redacción HTTP mediante
  `createLoggerHttpConfig`; deberá revisarse el diff antes de editar.
- `tests/corporate-security.test.ts` ejercita guard corporativo con material
  efímero y servicio de llaves con transporte controlado. La segunda prueba
  no demuestra conectividad remota.
- Existen suites de HTTP, correlación, logger, configuración, persistencia
  y coordinación, además de pruebas Mongo opcionales.
- `add-transactional-audit-coordination` está en 31/33 tareas al inspeccionar.
  Sus pendientes no se cierran desde la adopción corporativa.

### Seguridad AS-IS

Las specs distinguen autenticación, acceso y autorización de consumidor.
`corporate-observability` y el cambio de coordinación contienen contexto de
correlación que debe reconciliarse con el contrato implementado al probar:
no introducir headers nuevos desde Template ni restablecer propagación retirada.
La presencia de pruebas no demuestra aún el resultado de esta ejecución.

## Goals / Non-Goals

**Goals:** verificar integraciones en los límites de Logbook conservando
persistencia y contratos legacy y de coordinación.

**Non-Goals:** introducir un módulo Catalogs, desarrollar coordinación adicional,
modificar datos compartidos, publicar paquetes o certificar producción.

## Decisions

1. **Adopción conservadora.** Mantener puertos, mappers y reglas de auditoría.
   Documentar wrappers útiles en vez de eliminarlos por uniformidad.
2. **Seguridad TO-BE.** Ejecutar guard/configuración reales y pruebas de
   rechazo previo al caso de uso; inyectar dobles desde pruebas únicamente.
   El cifrado se verifica por interoperabilidad y round-trip con material
   sintético, sin desarrollar primitivas.
3. **Fixtures específicos.** Preservar códigos de Bitácora, `detalle`
   singular y ausencia de `codigo` en éxitos. Usar la correlación vigente
   del consumidor y registrar diferencias con SUPERVISER.
4. **Persistencia controlada.** Empezar con adaptadores en memoria/dobles;
   si se requiere Mongo local, delimitar base y operaciones antes de escribir,
   conforme a AGENTS.md. No usar datos reales ni atribuir paridad productiva.
5. **Diagnóstico mínimo.** Verificar redacción en bootstrap y errores;
   conservar correlación, operación, resultado y duración. No agregar un
   colector de métricas local contrario a `corporate-observability`.
6. **Health separado.** Conservar comprobación básica y verificar estados de
   dependencias por checks locales, sin declarar conexiones no probadas.

## Risks / Trade-offs

- Trabajo de coordinación concurrente → revisar diffs y contratos activos,
  detener cambios que requieran nuevas decisiones funcionales.
- Cambios previos de bootstrap → no sobrescribir ni atribuirlos a esta entrega.
- Persistencia simulada → marcar sus límites y separar resultados Mongo reales.
- Limitaciones de paquete → registrar bloqueo, conservar paquetes instalados.

## Migration Plan

1. Alinear composición/configuración y comprobar build, type-check y arquitectura.
2. Ejecutar regresiones, fixtures y persistencia controlada.
3. Actualizar inventario contractual, guía, lint, smoke y reporte enlazado.
4. Verificar este cambio sin cerrar los pendientes del cambio de coordinación.

Reversión: revertir únicamente el diff de adopción y repetir pruebas,
conservando el cambio previo de `src/main.ts` y el trabajo de coordinación.
No se requiere aprobación productiva para las verificaciones locales;
publicación, promoción y rollback productivo pertenecen a DevOps.
