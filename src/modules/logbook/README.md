# Logbook module

**Estrategia y contrato:** **APROBADOS** el 10/12/2026. La habilitación
operativa conserva los controles de allowlist, persistencia, rollback y routing.

This bounded context owns the Portal-Divisas audit capability. Its layers are
kept independent from any reference-only modules:

```text
presentation -> application -> domain <- infrastructure
```

The scaffold is intentionally free of runtime dependencies until the boundary,
ports, ownership rules, and security contract are implemented in their
respective tasks.

## Boundary decision

`logbook` owns the audit event model and the contracts for
`MonitoreoClientes.bitacoraPortalDivisas` and
`MonitoreoClientes.operacionesAuditoria`. The first collection stores only
final historical events; the second stores coordination state, idempotency,
expiration and transition history. It does not own the domain records that
produce an audit event, nor similarly named collections belonging to
`Middleware`, clients, questionnaires, benefits, IAM, or other bounded
contexts.

The dependency direction is:

```text
presentation -> application -> domain
infrastructure -> application/domain
```

- `domain` depends only on TypeScript and the standard library.
- `application` depends on domain models and ports.
- `presentation` translates HTTP and corporate contracts to application calls.
- `infrastructure` implements ports and contains database, proxy, and mapper
  concerns.
- No layer imports internal models, repositories, guards, controllers,
  providers, or tokens from another bounded context.

## Ownership and ACL

The central collection is accessed only through a logbook persistence port.
Access to a foreign audit collection is denied by default and requires an
explicit owner, contract, and ACL adapter approved by the owning context.
`logbook` must not perform direct cross-context reads, dual-write, schema
changes, or ownership changes.

## Persistence split

`LOGBOOK_DB` identifies the `MonitoreoClientes` database. The historical
collection is configured with `LOGBOOK_COLLECTION` and must point to
`bitacoraPortalDivisas`; the coordination collection is configured separately
with `LOGBOOK_COORDINATION_COLLECTION` and must point to
`operacionesAuditoria`.

`bitacoraPortalDivisas` stores only final audit events. `operacionesAuditoria`
stores `estadoAuditoria`, `estadoCambio`, idempotency, expiration and the
append-only `historialTransiciones`. Consumers access both collections only
through the authorized HTTP contract.

The Java legacy service remains the routing and write owner until the migration
gates are approved. Rollback is a routing/configuration operation and must not
require deleting data.

## Internal audit registration

`POST /interno/eventos-de-auditoria` accepts only the functional payload below:

```json
{
  "claveIdempotencia": "synthetic-operation-001",
  "idUsuario": "synthetic-user",
  "idModulo": "TEF/DIVISAS",
  "tipoAccion": "EDITAR",
  "descripcion": "Cambio sintético",
  "nombre": "Synthetic",
  "apellidoPaterno": "Tester",
  "datosAnteriores": { "activo": false },
  "datosActuales": { "activo": true }
}
```

`idConsumidor` is obtained only from the authorized principal. It authorizes the
request and scopes idempotency; it never replaces `idUsuario` and is not
returned. The transport headers are `x-id-consumidor` and `x-id-correlacion`;
`x-id-correlacion` is generated when absent. `consumerId`, `x-correlation-id`,
`x-request-id` and `x-trace-id` are historical evidence, not aliases. There is
no gateway, fallback, dual-write or backfill. `idCorrelacion` is obtained from the request
context, so a body value is rejected. Persistence generates `_id`; a successful response is `201` with
the generated hexadecimal `id`, inside an envelope with `mensaje`, `folio` and
`resultado`, without `codigo`. Reusing `claveIdempotencia` for the same
 `idConsumidor` returns `409` with the
`409.Portal-Divisas-Configuraciones-Bitacora.409409` code; another authorized
`idConsumidor` distinto puede reutilizar la clave.

## Transactional coordination TO-BE

The coordination contract adds:

```text
POST /interno/eventos-de-auditoria/preparar
POST /interno/eventos-de-auditoria/confirmar
POST /interno/eventos-de-auditoria/cancelar
POST /interno/eventos-de-auditoria/reconciliacion
GET  /interno/eventos-de-auditoria/{claveIdempotencia}
```

These routes are documented but remain disabled until their security, data,
concurrency, rollback and cutover gates are approved. They use
`MonitoreoClientes.operacionesAuditoria` for coordination and
`MonitoreoClientes.bitacoraPortalDivisas` only for the final historical event.
The simple registration endpoint keeps its independent legacy semantics.

OpenAPI declares `token`, `x-id-acceso` and `x-id-consumidor` as required on all
six internal operations and declares `x-id-correlacion` as optional on those
operations only. The legacy `/api/bitacora` operations do not inherit that
optional parameter. Missing correlation input is still generated and propagated
by the runtime.

All logbook error envelopes use
`<status>.Portal-Divisas-Configuraciones-Bitacora.<status><status>`, `info`,
and the singular `detalle` array. The corresponding `x-codigo`, `x-info` and
`x-detalle` headers contain the same public values. Authentication and
authorization failures never expose credentials or internal causes.

`datosAnteriores` and `datosActuales` are intentionally untyped business
documents. Each module may send its own properties; the service applies generic
JSON, size, depth, NoSQL-safety and secret/PII-key validations.

Examples use synthetic values and must not include credentials, tokens, headers,
or real personal data.

## Audit failure policy

Registration is bounded by the operation policy's positive `timeoutMs` and
`maxAttempts` values. Retries are only safe because persistence uses the
consumer plus idempotency key as a unique boundary; duplicate detection is
never retried as a successful write.

An `audit-required` operation, or any operation whose failure mode is `block`,
fails closed with a public service-unavailable error after its attempts are
exhausted. A `non-critical` operation with `degrade` returns a degraded result
and emits only redacted, correlatable failure metadata. Neither path bypasses
the caller's authorization or business rules.

The timeout bounds the request waiting time but cannot cancel a database
operation that has already been sent to an adapter. Adapters must therefore
remain idempotent, and late completion must not be treated as evidence that
the original request succeeded.
