# Matriz negativa contractual

| Escenario | Preparación sintética | Resultado esperado |
|---|---|---|
| `token` ausente | solo `x-id-acceso` | 401 corporativo `401.Portal-Divisas-Configuraciones-Catalogos.401401`, conserva el detalle de `ProxyAuthGuard`, no llega al caso de uso |
| `x-id-acceso` ausente | solo `token` | 401 corporativo `401.Portal-Divisas-Configuraciones-Catalogos.401401`, conserva el detalle de `KeysGuard`, no llega al caso de uso |
| payload PUT inválido | sin `id` o `activo` no booleano | 400 `PETICION_INCORRECTA` |
| payload POST inválido | sin `id` o descripción vacía | 400, sin escritura |
| divisa inexistente | PUT con id sintético ausente | 404 `SIN_RESULTADOS` |
| alta duplicada | POST con id ya creado | 400 `Ya existe un limite de divisa igual.` |
| región fallida | doble de propagación `{ matched: false }` | 500 y compensación |
| segmento fallido | regiones correctas, segmentos `{ matched: false }` | 500 y compensación |
| Bitácora/timeout | adaptador lanza error | 500, sin declarar alta |

Los tokens, JWT, PII y datos productivos no forman parte de esta matriz.
