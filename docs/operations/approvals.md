# Aprobaciones pendientes

Este artefacto registra los puntos que no pueden aprobarse desde el repositorio:

- Operación interna: contratos de Bitácora, TEF, Core, Datos, Seguridad,
  redacción de logs y procedimiento de reconciliación.
- Gerente de área y líder técnico: paridad, ventana de observación, SLO/NFR,
  criterios de bloqueo y cutover.

## Logging corporativo

Antes de habilitar `AWS_LOG_ENABLED` en un ambiente, Operaciones debe confirmar
por ambiente el bucket, prefijo, tamaño máximo, intervalo de carga y permisos
de escritura de `TEMP_FILES_PATH`. La evidencia debe referenciar solo el
ambiente y el identificador de cambio; no debe contener secretos, tokens,
headers reales ni PII.

### Criterios de rollback

Revertir la integración y desplegar con el comportamiento anterior si ocurre
cualquiera de estos eventos:

- aparece un secreto, header real, PII o dato financiero en stdout, metadata o
  archivo temporal;
- se emite más de un evento HTTP por solicitud;
- cambia una ruta, status, header, envelope `Portal-Divisas` o respuesta cifrada;
- el arranque no valida la configuración o no puede escribir en el directorio
  temporal antes de abrir el puerto;
- el monitoreo bloquea solicitudes o intenta contactar un destino no aprobado.

La validación de Seguridad y la confirmación operativa no se ejecutan en este
entorno por falta de infraestructura. El equipo AWS Cloud realizará las
validaciones correspondientes antes de habilitar el monitoreo en cada ambiente.

No se marcan tareas de aprobación como completadas sin evidencia firmada o
referenciada por los responsables.
