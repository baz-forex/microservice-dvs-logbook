# Design

## Context

`LogbookController` protege actualmente cada handler con
`@UseGuards(ProxyAuthGuard, AuditConsumerGuard)` y
`@UseEncryptionV2(null, null)`. `UseEncryptionV2` agrega internamente
`KeysGuard`; como Nest concatena la metadata de guards en el orden de aplicación
de decorators, la metadata observada queda como
`[KeysGuard, ProxyAuthGuard, AuditConsumerGuard]`.

La aplicación ya registra en `main.ts` los esquemas OpenAPI `proxy-token` y
`proxy-access`, cuyos nombres reales de header provienen de configuración.
`LogbookController` sólo declara actualmente `x-id-consumidor` como header
común.

## Goals / Non-Goals

**Goals:**

- Hacer que todas las rutas de `LogbookController` hereden los requisitos
  Swagger del token de proxy y del acceso corporativo.
- Garantizar que la ejecución efectiva de guards autentique el token, valide
  `x-id-acceso` y después autorice `x-id-consumidor`.
- Fijar pruebas de metadata, documento OpenAPI y rechazo HTTP `401` sin
  ejecutar casos de uso ni persistir datos.

**Non-Goals:**

- No reemplazar `ProxyAuthGuard`, `KeysGuard`, `KeysService` o
  `AuditConsumerGuard`.
- No cambiar headers canónicos, rutas, payloads, envelopes, allowlist ni
  semántica de errores fuera del rechazo corporativo ya definido.
- No cambiar la configuración de credenciales, llaves, datos, colecciones,
  índices o persistencia.

## Decisions

### Guards corporativos separados por nivel

Declarar `@UseGuards(ProxyAuthGuard)` en `LogbookController` y mantener
`@UseEncryptionV2(null, null)` junto con `@UseGuards(AuditConsumerGuard)` en
cada handler. Nest procesa los guards de controller antes de los guards del
handler, por lo que la composición efectiva será:

```text
[controller] ProxyAuthGuard
        |
        v
[handler]   KeysGuard -> AuditConsumerGuard
```

Esto evita duplicar `KeysGuard`, conserva el interceptor y metadata de
`UseEncryptionV2`, y deja la autorización local como último control.

La alternativa de declarar los tres guards manualmente en cada handler se
descarta porque `UseEncryptionV2` seguiría agregando `KeysGuard`, con riesgo de
duplicación o de retirar accidentalmente el interceptor de cifrado.

### Seguridad OpenAPI como requisito combinado

Declarar en el controller un único requisito OpenAPI que combine los esquemas
`proxy-token` y `proxy-access`, además del `ApiHeader` existente para
`x-id-consumidor`. Un objeto de requisito combinado expresa que ambos esquemas
son necesarios; dos entradas independientes en el arreglo `security` podrían
interpretarse como alternativas.

Los nombres de los headers reales seguirán viniendo de `main.ts` y su
configuración. Los valores nunca se incluyen en metadata, ejemplos ni
fixtures.

### Prueba HTTP negativa aislada

Reutilizar los dobles sintéticos ya presentes en `tests/http.test.ts`: el
`KeysService` rechazará un acceso distinto al marcador sintético y la prueba
enviará token y consumidor válidos con un acceso inválido. La aserción será
`401`, sin depender del servicio corporativo real ni alterar persistencia.

La prueba de reflexión cubrirá todos los handlers de `LogbookController`,
incluyendo las rutas de coordinación, y comprobará que la metadata de clase y
handler produce el orden esperado. Una prueba del documento generado
confirmará que las operaciones incluyen el requisito combinado y el header de
consumidor.

## Risks / Trade-offs

- **[La metadata de guards puede cambiar al mover un decorator de método a
  controller]** -> Validar explícitamente la combinación de metadata de clase
  y handler, además de ejecutar una petición HTTP negativa.
- **[El esquema OpenAPI puede documentarse como alternativas si se declaran
  entradas separadas]** -> Usar un único objeto de requisito con ambos esquemas
  y verificar el JSON generado.
- **[Los dobles de prueba podrían ocultar una diferencia del paquete
  corporativo]** -> Mantener las pruebas unitarias existentes de
  `ProxyAuthGuard`/`KeysService` y no modificar `node_modules` ni la semántica
  de los paquetes.
- **[Un cambio de orden puede afectar rutas existentes]** -> Ejecutar las
  pruebas HTTP de Bitácora y los chequeos `type-check` y `architecture`; el
  rollback consiste en revertir únicamente los decorators y las pruebas
  asociadas.

## Migration Plan

1. Ajustar la metadata del controller y de sus handlers sin cambiar rutas ni
   configuración.
2. Agregar las aserciones de Swagger y rechazo HTTP usando únicamente valores
   sintéticos.
3. Ejecutar `pnpm type-check`, `pnpm architecture` y las pruebas HTTP y de
   seguridad relacionadas.
4. Desplegar como cambio de aplicación sin migración de datos. Si falla la
   verificación, revertir el cambio de decorators y pruebas; no se requiere
   rollback de base de datos.
