# Decisions

- 2026-08-27: Used Expo Router with a compact feature-folder structure from the specification.
- 2026-08-27: Used verified email/password Auth for MVP reliability and local development simplicity.
- 2026-08-27: Normalized ledger users by UUID order for deterministic balance signs and database-level pair uniqueness.
- 2026-08-27: Reversal entries are created as pending entries, so the counterparty still confirms shared financial corrections.
- 2026-08-27: RLS tests are documented as SQL harness cases because a live Supabase local database is required to execute Auth/RLS behavior.
