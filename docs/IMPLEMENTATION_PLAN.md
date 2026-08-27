# Implementation Plan

1. Project foundation: initialize Expo/TypeScript, routing, environment handling, shared UI, query client, and validation.
2. Database foundation: Supabase migration with profiles, ledgers, members, transactions, invites, audit events, RLS, views, and RPCs.
3. Auth/profile: email/password sign up, sign in, recovery, session restore, profile editing, logout, and deletion request.
4. Connections: invite creation, token acceptance, self/expired/reused protections, and unique one-to-one ledgers.
5. Transactions: pending creation, counterparty confirm/reject, creator cancel, correction reversal, exact minor-unit math.
6. Ledger UI: home overview, ledger detail, balance wording, pending actions, transaction detail, realtime invalidation.
7. Quality: unit tests for ledger math, documented RLS/security tests, setup/release docs, lint/typecheck/test gates.
