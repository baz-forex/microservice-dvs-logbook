# Design

## Context

See `proposal.md` for the motivation. `src/main.ts` builds the OpenAPI
configuration from `loadConfig()` and passes the generated document to
`SwaggerModule.setup`. `tests/http.test.ts` currently creates a second
`DocumentBuilder`, so its assertions do not inspect the exact document attached
by the application.

The requirement being verified is already specified by
`align-logbook-security-documentation`; this change adds test evidence only and
does not alter that contract.

## Goals / Non-Goals

**Goals:**

- Exercise the OpenAPI generation path used by application bootstrap.
- Prove configured proxy/access header names appear in their security schemes
  while every Logbook operation retains both scheme references and the required
  `x-id-consumidor` parameter.
- Keep the test independent of real credentials and restore environment state.

**Non-Goals:**

- Change the security scheme identifiers, guards, HTTP behavior, or production
  header defaults.
- Add or modify a system requirement; this is test coverage for an existing
  requirement.

## Decisions

### Inspect the document created by bootstrap

Assign the `SwaggerModule.createDocument(...)` result to a local variable in
`createApplication`, pass that same object to `SwaggerModule.setup`, and return
it with the existing `{ app, config }` test helper result. The test will inspect
the returned document after application initialization, instead of building a
parallel document with a separate `DocumentBuilder`.

This is narrower than extracting a general OpenAPI factory and does not change
the HTTP surface. The returned object is an internal bootstrap/test result; no
endpoint or published contract is added.

### Use synthetic environment overrides

Set alternate, synthetic `PROXY_HEADER_NAME` and `SECURITY_HEADER_NAME` values
for the test before creating the application, then restore the previous values
in cleanup. Assert the actual OpenAPI `components.securitySchemes` header names
and each Logbook operation's combined security requirement and required
`x-id-consumidor` parameter.

Prefer this over only testing `loadConfig()` because the existing configuration
unit test already covers normalization, while the gap is propagation through
document generation.

## Risks / Trade-offs

- **[Environment state can leak to other tests]** → Save original values and
  restore them in `finally`/test cleanup; use synthetic names only.
- **[The test might inspect a document different from the served one]** →
  Pass the exact object returned by `SwaggerModule.createDocument` to both
  `SwaggerModule.setup` and the test result.
- **[Changing the bootstrap helper return shape could couple tests to startup]**
  → Keep the addition limited to the generated OpenAPI document and retain
  existing `app` and `config` return properties.

## Migration Plan

1. Expose the exact generated document from `createApplication` without changing
   the configured schemes or the Swagger setup path.
2. Add the alternate-header test and ensure environment values are restored
   even if an assertion fails.
3. Run the focused HTTP test, `pnpm type-check`, and `pnpm architecture`.
4. No deployment migration or runtime rollback is required; revert the test and
   test-only return property if verification fails.
