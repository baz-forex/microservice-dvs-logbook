# Evidencia de validación local

## Cambio `integrate-common-module`

- `pnpm test`: 51 pruebas exitosas; la prueba detrás del gateway queda omitida
  cuando no existe `GATEWAY_BASE_URL`.
- `pnpm lint`: aprobado.
- `pnpm architecture`: aprobado.
- `pnpm build`: aprobado.
- `pnpm build:tools`: aprobado.
- `pnpm test:contract`: aprobado para las 14 operaciones de catálogo.
- `pnpm test:e2e`: omitido sin `GATEWAY_BASE_URL`.
- `pnpm test:parity`: omitido sin `JAVA_BASE_URL` y `NEST_BASE_URL`.

Las omisiones requieren ejecutar nuevamente las pruebas cuando los sistemas
externos estén disponibles. No se registran URLs, headers, tokens ni datos
operativos en este artefacto.
