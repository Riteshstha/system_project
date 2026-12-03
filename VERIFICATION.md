# Verification and release gates

## Executed in the editing environment

- Dependency installation attempted with `npm ci --no-audit --no-fund`: failed. npm logs show repeated EAI_AGAIN DNS failures for registry.npmjs.org. No complete dependency tree was obtained.
- Parsed all TypeScript/TSX source files using the installed TypeScript compiler API, and checked local relative and `@/` imports against disk. No syntax or local-import issues after corrections. This is not semantic TypeScript checking.
- Executed eight dependency-free money-conversion assertions, seven RFC 6238 reference vectors, and a TOTP generation/verification round-trip using transpiled source. All passed.
- Bootstrap JavaScript syntax check passed.
- Final archive integrity check performed.

## Not executed / release blockers

Prisma generation/schema validation, full TypeScript checking, Next.js build, Vitest suite, Docker build, database-backed and browser tests, provider sandbox tests, email delivery tests and accessibility testing were not executed because dependencies or external infrastructure are unavailable. Do not treat the package as production-ready or deploy over an existing installation without staging validation.

## Acceptance checklist (execute on a machine with dependencies)

1. Fresh database: generate Prisma client, apply schema, seed admin and catalog; boot application; check both health endpoints.
2. Admin login, logout, wrong password, expired/revoked cookie, non-admin forbidden on admin API, disabled account rejected. Verify existing TOTP-enabled accounts can sign in. Enrollment/recovery for MFA is not implemented.
3. Create packages, change prices and active status; confirm only active packages appear in pricing/order UI and server recomputes prices. Confirm order and quote creation from public forms with Turnstile.
4. Create and assign client accounts, change role/status, verify password change and reset email. Confirm private account data is never present in guest tracking output.
5. Create quote, accept as assigned client, advance project status and configure website links. Verify second client cannot accept or mutate the first client's quote, order or billing records.
6. Issue invoice, verify it appears in client dashboard, record a real offline payment reference, verify paid status and transaction/audit entries. Test duplicate and cross-tenant actions.
7. Create recurring service, invoke renewal endpoint with valid secret, settle renewal invoice and verify period advancement. Test cancellation and grace/suspension rules. Check repeated and concurrent renewal calls.
8. Submit DNS request as a client; resolve in admin; confirm client only sees own requests. Apply actual DNS changes through the provider separately.
9. Validate payment gateway contracts in merchant sandbox before enabling; test failed, pending, duplicate, altered amount and concurrent callbacks, payment attempt reconciliation and refunds. The original provider adapters require further contract verification.
10. Verify public and portal screens on desktop/mobile, keyboard interaction and reduced motion. Run typecheck, tests, production build and Docker smoke test.

## Deliberate architecture decisions

- One canonical application and Prisma schema instead of two divergent apps; both portal URL namespaces preserved on port 3000.
- Online gateways opt-in, mock gateway restricted, unsupported Fonepay disabled. Manual recording is available as a separate audited workflow.
- DNS uses a managed request workflow rather than claiming live DNS control without verified ownership/provider access.
- System fonts replace build-time Google Fonts to avoid external font downloads; the existing visual theme remains in place.
- Existing schema changes need reviewed migration before production; no database contents or credentials are shipped.
