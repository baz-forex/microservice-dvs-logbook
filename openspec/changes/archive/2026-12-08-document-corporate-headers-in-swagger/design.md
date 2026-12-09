# Design

## Context

See `proposal.md` for the motivation. `src/main.ts` builds the OpenAPI document using the configured proxy-token and access header names, then registers it with Swagger. The document already carries security schemes for those headers, and `LogbookController` declares `x-id-consumidor` as a required header. The generated document is covered in `tests/http.test.ts`.

## Goals / Non-Goals

**Goals:**
- Make the configured corporate header names visible as required header parameters on every Logbook operation.
- Keep the existing security schemes, consumer header parameter, and runtime authentication unchanged.

**Non-Goals:**
- Changing the Portal-Divisas YAML contract, request handling, or authentication behavior.
- Adding example credential values or exposing secrets in the OpenAPI document.

## Decisions

- Add the configured header parameters to the generated OpenAPI operations after document creation and before Swagger setup. This centralizes the documentation change, covers all Logbook operations, and uses runtime configuration rather than hard-coded names.
- Preserve the existing security schemes and security requirements. They express authentication requirements separately from the operation parameters that make headers visible in the UI.
- Avoid adding duplicate operation parameters when a matching header is already present. Keep `x-id-consumidor` intact.
- Extend the existing OpenAPI test to assert that every Logbook operation contains required parameters for the configured proxy and access header names, while retaining the security declarations. Continue using synthetic names and do not assert or emit credential values.
- Prefer generated-document adjustment over static header decorators: static names would not follow `PROXY_HEADER_NAME` and `SECURITY_HEADER_NAME`.

## Risks / Trade-offs

- [Security schemes and operation parameters describe the same headers in two ways and could appear duplicated in interactive tooling] -> Keep both because the security declaration preserves authentication semantics while the parameters satisfy per-operation visibility; verify the generated document and Swagger interaction without real credentials.
- [A later operation-level header with the same name could be duplicated] -> Check existing parameters by header name before adding configured parameters and keep the test over every Logbook operation.

## Migration Plan

No data or runtime migration is required. Deploy as a documentation-only change. Roll back by reverting the OpenAPI document adjustment and its test; authentication behavior remains unchanged.
