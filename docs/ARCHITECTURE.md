# Architecture

Hisab Kitab is an Expo Router React Native app backed by Supabase Auth, PostgreSQL, RLS, Realtime, and RPC functions.

The mobile app treats Supabase as the trusted boundary. Screens call typed feature APIs, feature APIs call RLS-protected tables or validated RPCs, and TanStack Query owns server-state caching. SecureStore persists the Supabase session on native platforms.

Ledger sign convention: `user_a_id` and `user_b_id` are deterministic UUID order. A confirmed transaction from `user_a` to `user_b` adds to the ledger balance, meaning `user_b` owes `user_a`. A confirmed transaction from `user_b` to `user_a` subtracts. The UI converts this into "You owe", "<name> owes you", or "Settled" for the signed-in viewer.

Transaction state machine:

`PENDING -> CONFIRMED` by counterparty.
`PENDING -> CANCELLED` by creator.
`PENDING -> REJECTED` by counterparty.
`CONFIRMED -> PENDING reversal entry -> CONFIRMED reversal` for corrections.

Realtime events are refresh hints only. Screens invalidate/refetch authoritative queries after mutations and realtime notifications.
