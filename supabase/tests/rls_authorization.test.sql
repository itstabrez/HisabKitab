begin;

-- Intended for `supabase test db` / pgTAP-capable local Supabase projects.
-- These cases document the security gate required before production release:
-- 1. User A and B can select their shared ledger and transactions.
-- 2. User C cannot select, confirm, reject, cancel, or reverse that ledger's transactions.
-- 3. The creator cannot confirm their own pending transaction.
-- 4. Expired, reused, or self invites fail.
-- 5. Duplicate invite acceptance returns the existing unique ledger pair.
-- 6. Repeated create_transaction with the same idempotency key returns one transaction.
-- 7. A transaction can be permanently deleted only after the counterparty approves a pending delete request.

rollback;
