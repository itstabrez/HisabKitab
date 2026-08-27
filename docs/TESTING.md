# Testing

Run local checks:

```sh
npm run typecheck
npm run lint
npm test
```

Ledger math tests live in `tests/ledgerMath.test.ts`.

RLS/security cases are documented in `supabase/tests/rls_authorization.test.sql` for a local Supabase test project. Before production release, run them against seeded Auth users with `supabase test db` or an equivalent pgTAP harness.

E2E smoke flow to verify manually or automate with Detox/Maestro:

Create users A and B, connect by invite, A records INR 40,000 given to B, B confirms, B records INR 5,000 given to A, A confirms, A records INR 10,000 given to B, B confirms, both users see INR 45,000 owed by B to A.
