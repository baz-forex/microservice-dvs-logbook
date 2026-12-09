# Proposal

## Why

The generated Swagger document describes the configured corporate headers as security schemes, but does not expose `token` and `x-id-acceso` as required header parameters on each operation. This makes the interactive API documentation less explicit than the Portal-Divisas contract and can prevent consumers from seeing these headers alongside each operation.

## What Changes

- Declare the configured proxy-token and access headers as required parameters on every Logbook operation in the generated OpenAPI document.
- Keep the existing security schemes and `x-id-consumidor` header requirement.
- Ensure Swagger documents header names only and never exposes credential values.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `corporate-request-security`: Specify that configured corporate headers are visible as required header parameters for every Logbook operation, in addition to their existing security declarations.

## Impact

- `src/main.ts`: generated OpenAPI document.
- `tests/http.test.ts`: OpenAPI assertions for required configured headers on each Logbook operation.
- No runtime authentication behavior, routes, or Portal-Divisas contract payloads change; no new dependencies are expected.
