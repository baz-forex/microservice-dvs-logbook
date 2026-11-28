# Inventario contractual de Catalogos

Fuente de verdad funcional: `api-portal-divisas/src/main/java/.../CatalogosController.java`,
`CatalogosServiceImpl.java`, `CatalogosDao.java` y escenarios de
`coleccion-bruno-apd/CATALOGOS`. No se incluyen rutas TEF.

| # | Método | Ruta exacta | Operación Java | Colección/proyección | Vacío |
|---:|---|---|---|---|---|
| 1 | GET | `/api/catalogos/paises` | `getCatPaisNacionalidad` | `catNacionalidades`, `descripcion ASC` | 404 `SIN_RESULTADOS` |
| 2 | GET | `/api/catalogos/estados` | `getCatEstados` | `catEstados`, `descripcion ASC` | 404 `SIN_RESULTADOS` |
| 3 | GET | `/api/catalogos/divisas` | `getCatDivisas` | `catMonedas`, `_id != OLP`, `_id ASC` | 404 `SIN_RESULTADOS` |
| 4 | PUT | `/api/catalogos/divisas` | `actualizaDivisa` | `catMonedas.activo` | 404 `SIN_RESULTADOS` |
| 5 | POST | `/api/catalogos/divisas/registrar` | `registraDivisa` | `catMonedas` + regiones + segmentos + Bitácora | 400 duplicado |
| 6 | GET | `/api/catalogos/identificaciones` | `getCatIdentificaciones` | `id_cliente_amigo -> id`, `descripcion`, `activo`, `_id DESC` | 404 |
| 7 | GET | `/api/catalogos/estatus-cotizacion` | `getCatEstatusCotizacion` | `compra.estatus_banca -> descripcion`, `activo=true` | 404 |
| 8 | GET | `/api/catalogos/TipoOperacion` | `getCatTipoOperacion` | `catTipoOperacion`, `_id ASC` | 404 |
| 9 | GET | `/api/catalogos/TipoCliente` | `getCatTipoCliente` | `catTipoCliente`, `_id ASC` | 404 |
| 10 | GET | `/api/catalogos/campanias/PerfilCliente` | `getCatPerfilClienteCampanias` | `catPerfilClienteCampanias`, `_id ASC` | 404 |
| 11 | GET | `/api/catalogos/campanias/TipoLimite` | `getCatTipoLimiteCampanias` | `catTipoLimiteCampanias`, `_id ASC` | 404 |
| 12 | GET | `/api/catalogos/campanias/TipoAcumulado` | `getCatTipoAcumuladoCampanias` | `catTipoAcumuladoCampanias`, `_id ASC` | 404 |
| 13 | GET | `/api/catalogos/campanias/Estatus` | `getCatEstatusCampanias` | `catEstatusCampanias`, `_id ASC` | 404 |
| 14 | GET | `/api/catalogos/campanias/RangoEdades` | `getCatRangoEdadesCampanias` | `catRangoEdadesCampanias`, `_id ASC` | 404 |

## Respuesta

`ResponseApi` omite propiedades vacías. Éxito usa `200.Portal-Divisas.200`;
errores usan el código HTTP en `codigo`, `mensaje`, `folio`, `info` y
`detalles`. `folio`, timestamps, IDs de auditoría y correlation IDs no son
comparables; cualquier otro cambio es una diferencia funcional.

Los `401` generados antes del controlador por `ProxyAuthGuard` o `KeysGuard`
son la excepción corporativa: usan el código
`401.Portal-Divisas-Configuraciones-Catalogos.401401`, un folio `ObjectId`,
la URL de información correspondiente y la propiedad singular `detalle`.
El detalle conserva el mensaje público original, tanto en el body como en
`x-detalle`; `x-codigo`, `x-mensaje`, `x-folio` y `x-info` repiten el envelope.
Los errores de validación, ausencia de información y negocio conservan
`Portal-Divisas` y `detalles`.

## Seguridad

El gateway/proxy verifica `token` y `x-id-acceso`. Las solicitudes Bruno usan
`Authorization`/JWT y deben normalizarse en el gateway hacia esos headers; no se
copian tokens reales a fixtures.
