# Convivencia, shadow traffic y rollback

1. Mantener Java como ruta primaria; desplegar NestJS detrás del gateway con
   `USE_IN_MEMORY=false` y configuración validada por el equipo propietario.
2. Comparar únicamente lecturas con `tests/parity/compare-readings.ts` y datos
   sintéticos/anónimos aprobados. Normalizar solo los campos de la lista cerrada
   de `src/common/normalizer.ts`.
3. No enviar PUT ni POST al shadow target. Las escrituras se habilitan solo
   después de aprobar paridad funcional y de seguridad.
4. Ante divergencia crítica, quitar NestJS del routing, congelar nuevas
   escrituras de ese servicio y conservar logs/snapshots para reconciliación.
5. El rollback no ejecuta borrados automáticos ni sobrescribe Java. La
   reconciliación requiere aprobación del propietario de datos.

Los endpoints de gateway y los umbrales SLO son decisiones operativas
pendientes; este documento no los inventa.
