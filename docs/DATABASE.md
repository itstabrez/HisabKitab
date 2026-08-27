# Database

The first migration is `supabase/migrations/20260827112000_initial_schema.sql`.

Tables:

- `profiles`: one row per auth user, minimal public identity, optional phone, deletion request timestamp.
- `ledgers`: one active INR ledger per normalized user pair.
- `ledger_members`: membership and read timestamps.
- `transactions`: immutable confirmed ledger entries plus pending/rejected/cancelled states; amounts are `bigint` minor units.
- `invites`: hashed high-entropy tokens, seven-day expiry, one accepted user.
- `audit_events`: safe append-only operational events.
- `transaction_delete_requests`: two-person approval requests for permanent transaction deletion.

Security:

- RLS is enabled on all exposed tables.
- Members can read their ledgers and transactions.
- Ordinary clients do not insert/update/delete ledgers or transactions directly.
- RPCs validate membership, status transitions, self-confirm rules, invite expiry, self invites, and idempotency.
- Permanent transaction deletion happens only in `approve_transaction_delete`, and the requester cannot approve their own request.

Balance:

`ledger_overview` and `get_ledger_detail` derive balances from confirmed transactions. No current balance is stored as source of truth.
