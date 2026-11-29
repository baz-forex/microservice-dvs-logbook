# Logbook module

This bounded context owns the Portal-Divisas audit capability. Its layers are
kept independent from `catalogs`:

```text
presentation -> application -> domain <- infrastructure
```

The scaffold is intentionally free of runtime dependencies until the boundary,
ports, ownership rules, and security contract are implemented in their
respective tasks.

## Boundary decision

`logbook` owns the audit event model and the contract for
`MonitoreoClientes.bitacoraPortalDivisas`. It does not own the domain records
that produce an audit event, nor similarly named collections belonging to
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
  providers, or tokens from `catalogs`.

## Ownership and ACL

The central collection is accessed only through a logbook persistence port.
Access to a foreign audit collection is denied by default and requires an
explicit owner, contract, and ACL adapter approved by the owning context.
`logbook` must not perform direct cross-context reads, dual-write, schema
changes, or ownership changes.

The Java legacy service remains the routing and write owner until the migration
gates are approved. Rollback is a routing/configuration operation and must not
require deleting data.
