Hisab KITAB
Codex Master Product & Engineering Specification
A simple, shared personal money ledger for “I gave / I received / I returned” transactions.

Primary objective: Codex should be able to create a complete, clean, testable mobile MVP from this document without inventing core product behavior. The app must be safe to evolve later.

Target: iOS + Android • React Native / Expo • TypeScript • Supabase/PostgreSQL
Default currency: INR (₹) • Architecture supports additional currencies later

1. Executive Product Definition
   Build a mobile application called Hisab Kitab that lets two people keep one shared, chronological record of money exchanged between them. The app is not a bank, wallet, payment processor, lending platform, or accounting package. It only records obligations and repayments entered by users.
   The core example
   Person A gives Person B ₹40,000. The shared ledger balance becomes ₹40,000 owed by B to A.
   B returns ₹5,000 to A. The outstanding balance becomes ₹35,000 owed by B to A.
   A later gives B another ₹10,000. The outstanding balance becomes ₹45,000 owed by B to A.
   Both A and B must see the same ledger, the same transaction history, and the same current balance. A user can simultaneously have separate ledgers with many different people.
   Non-negotiable accounting rule: Never store “current balance” as the source of truth. Store immutable confirmed ledger entries and derive the balance from them. A cached balance may exist only as an optimization and must be safely rebuildable.

2. MVP Scope
   Included in v1
   Create an account, sign in, sign out, reset/recover access, and maintain a minimal profile.
   Find/connect with another user through a shareable invite link/code and a verified account identity. Avoid exposing the full user directory.
   Create a private one-to-one ledger (“Hisab”) between two users.
   Record money given to the other person, money received from the other person, and repayments/returns.
   Show the signed current outstanding balance and a human-readable explanation: “You owe X” / “X owes you Y” / “Settled”.
   Show complete transaction history, date/time, amount, creator, optional note, status, and audit timestamps.
   Counterparty confirmation flow so one user cannot silently alter the shared financial record.
   Edit/cancel only while a transaction is pending; after confirmation use a reversal/correction entry, never destructive editing.
   Push/in-app refresh via Supabase Realtime for shared ledger changes.
   Offline-friendly reading of recently loaded data; writes require connectivity in v1 and must fail gracefully.
   Profile, app settings, privacy/legal placeholders, account deletion request flow, and logout.
   Automated tests for ledger math, permissions, and key flows.
   Explicitly out of scope for v1
   No UPI/card/bank transfers or payment collection.
   No interest calculation, EMI schedule, loan underwriting, credit score, or debt collection.
   No group ledger or split-bill feature.
   No receipt OCR, bank statement import, contact-book upload, or automatic transaction detection.
   No web admin dashboard unless required for operational support later.
   No ads, subscriptions, referral rewards, or monetization in the MVP.
3. Product Language & Balance Semantics
   The UI should avoid ambiguous debit/credit terminology. For a ledger viewed by the signed-in user, always express the result from that user’s perspective.
   Situation
   Displayed amount
   Primary label
   Other person gave me money
   Positive obligation against me
   You owe <name> ₹X
   I gave the other person money
   Receivable for me
   <name> owes you ₹X
   Net balance is zero
   ₹0
   Settled
   Internally, use one deterministic signed convention. Recommended: ledger balance is stored/derived from the perspective of user_a: positive means user_b owes user_a; negative means user_a owes user_b. API/view-model code converts that to the current user’s perspective.
   Transaction effect
   For a confirmed transfer where FROM gives money TO: - If FROM == user_a and TO == user_b: delta = +amount - If FROM == user_b and TO == user_a: delta = -amount ledger_balance = SUM(delta of CONFIRMED, non-reversed effective entries)  Example (A=user_a, B=user_b): A -> B 40,000 delta +40,000 balance +40,000 B -> A 5,000 delta -5,000 balance +35,000 A -> B 10,000 delta +10,000 balance +45,000
4. Recommended Technology Stack
   Use a deliberately small production-oriented stack. Avoid building a custom backend server unless a future requirement demands it.
   Mobile: React Native with Expo and TypeScript. Use Expo Router for file-based navigation.
   Backend platform: Supabase. Use Supabase Auth, PostgreSQL, Row Level Security (RLS), Realtime, and server-side SQL/RPC functions where atomicity or permission enforcement is important.
   Data fetching/cache: TanStack Query for remote server state. Keep transient UI state local; use a very small store only where genuinely necessary.
   Forms/validation: React Hook Form + Zod (or equivalent schema validation) with shared validation rules.
   Secure local secrets/tokens: platform secure storage through Expo SecureStore. Never store auth tokens in plain AsyncStorage.
   App build/release: Expo Application Services (EAS) for repeatable Android/iOS builds, credentials, and release channels.
   Observability: error/crash reporting abstraction (for example Sentry) configured by environment; never log transaction notes or sensitive auth data by default.
   CI: GitHub Actions (or equivalent) for lint, typecheck, unit tests, migration checks, and build validation.
   Dependency policy: Codex should select current stable, mutually compatible versions at implementation time and lock them. Do not blindly pin versions from this specification.

5. Architecture
   Mobile App (Expo / React Native)  |  | HTTPS + Supabase client  v Supabase  +-- Auth  +-- PostgreSQL  | +-- profiles  | +-- ledgers  | +-- ledger_members  | +-- transactions  | +-- invites  | +-- audit_events (minimal)  +-- Row Level Security  +-- Realtime subscriptions  +-- RPC / SQL functions for atomic transaction confirmation/reversal  No client may bypass RLS. The mobile app never receives a Supabase service-role key.
   Keep the project as one repository unless there is a strong reason to split it. Database migrations, seed data, generated DB types, mobile application, tests, and docs should live together.
6. Identity, Connection & Ledger Creation
   Authentication
   For the MVP, support a reliable Supabase authentication method that can be operated in production. Prefer verified email + password for simplest deployment, with phone number stored optionally in profile. Phone OTP may be enabled later or substituted if SMS infrastructure is intentionally configured. Do not make the app depend on a paid SMS provider for local development.
   Connecting two people
   Do not expose a searchable global list of users. A user creates an invite from “Add Person”. The invite contains a random, high-entropy token and optional label. It can be shared as a deep link or copied code. When another authenticated user accepts it, the server atomically creates or returns the unique ledger between those two users.
   Invite tokens must expire (recommended 7 days), be one-time or safely idempotent, and be stored hashed if practical.
   A user cannot accept their own invite.
   The same pair of users should have at most one active personal ledger in v1. Enforce uniqueness at the database layer.
   Both members may rename the counterparty locally in the future; v1 can display profile display_name.
7. Transaction Lifecycle
   A shared financial record should not be mutable by one side without the other side being able to see and acknowledge it. Therefore use this simple state machine:
   PENDING --counterparty confirms--> CONFIRMED PENDING --creator cancels----------> CANCELLED PENDING --counterparty rejects------> REJECTED CONFIRMED --correction needed--------> new REVERSAL entry + optional replacement entry  Only CONFIRMED effective entries affect the official outstanding balance.
   Creation workflow
   User opens a person/ledger and taps “Add Entry”.
   Choose direction using natural language: “I gave money” or “I received money”.
   Enter amount in rupees and optional note/date. Amount must be > 0 and represented in minor units (paise) as an integer, never floating point.
   Client sends intent; database assigns canonical from_user_id and to_user_id and validates both are members of that ledger.
   Entry becomes PENDING. Creator sees “Waiting for confirmation”; counterparty sees an action to confirm or reject.
   Confirmation is atomic and idempotent. After confirmation, both clients update immediately via Realtime/query invalidation.
   Why confirmation is included
   Without confirmation, one person could create a false ₹1,00,000 debt and make it appear as a shared fact. Confirmation keeps the app simple while making the shared ledger trustworthy. If a future product decision wants instant records between trusted contacts, add a per-ledger “auto-confirm entries from this person” setting later; do not weaken the v1 data model.
8. Database Design
   Use UUID primary keys, timestamptz in UTC, strict foreign keys, check constraints, indexes, and database-level authorization. Amount fields use BIGINT minor units (paise). Currency is a 3-letter ISO code, default INR.
   Table
   Purpose / key columns
   profiles
   id uuid PK/FK auth.users; display_name; phone optional; avatar_url optional; created_at; updated_at
   ledgers
   id uuid PK; user_a_id; user_b_id; currency; status; created_at; updated_at; unique normalized user pair
   ledger_members
   ledger_id; user_id; joined_at; last_read_at; PK(ledger_id,user_id)
   transactions
   id; ledger_id; from_user_id; to_user_id; amount_minor bigint; currency; note; occurred_at; status; created_by; confirmed_by; confirmed_at; reversal_of_id nullable; created_at; updated_at
   invites
   id; created_by; token_hash or token; expires_at; accepted_by; accepted_at; status; created_at
   audit_events
   id; actor_user_id; ledger_id nullable; transaction_id nullable; event_type; created_at; safe_metadata jsonb
   Important constraints
   from_user_id != to_user_id
   amount_minor > 0
   transaction.currency must equal ledger.currency for v1
   Both from_user_id and to_user_id must be members of the ledger
   Only valid status transitions are allowed
   reversal_of_id references a confirmed transaction in the same ledger
   A transaction cannot be reversed more than once unless a deliberate compensating-entry model is implemented
   Ledger pair uniqueness is enforced using normalized user IDs, not only client checks
   Balance query
   Create a database view or secure RPC that returns each ledger with current balance, pending count, last transaction summary, and counterparty profile. For correctness, calculate from confirmed transactions. Optimize only after measuring real usage.
9. Row Level Security & Authorization
   RLS is mandatory on every user-owned/shared table. Treat the mobile application as an untrusted client.
   profiles: authenticated users can read their own profile; expose only a deliberately limited public profile projection to counterparties.
   ledgers / ledger_members: readable only by members of that ledger.
   transactions: readable only by ledger members. Insert only through a validated RPC or policy that ensures the caller is a member and is the creator.
   Pending transaction: creator may cancel; counterparty may confirm or reject; creator cannot self-confirm a transaction they created.
   Confirmed transaction: no client-side delete or direct semantic edit. Corrections are append-only reversals.
   invites: creator can inspect/revoke their own; acceptance must validate token, expiration, authenticated user, and self-invite rules server-side.
   audit_events: insert through trusted functions; ordinary clients should not be able to rewrite/delete events.
   Security gate: Do not mark the project complete until RLS tests prove that User C cannot read or modify a ledger/transaction belonging only to Users A and B.

10. Required Screens
    Screen
    Requirements
    Splash / Session Restore
    Restore auth session, route to auth or home, show non-blocking startup state.
    Sign Up / Sign In / Recovery
    Minimal production auth UI with validation and friendly errors.
    Home / My Hisab
    List counterparties with current status: “You owe…”, “…owes you”, or “Settled”; pending badge; last activity.
    Add Person
    Generate invite link/code; paste/enter an invite code; explain that the other person needs an account.
    Ledger Detail
    Counterparty identity, large current balance, pending items, chronological confirmed history, Add Entry CTA.
    Add Entry
    I gave / I received segmented choice, amount, optional note, date, review/submit.
    Transaction Detail
    Direction, formatted amount, status, creator, date, note, confirmation/reject/cancel actions when allowed, reversal linkage.
    Profile / Settings
    Name, optional phone, sign out, app version, legal/privacy links, delete-account path.
    Empty / Error / Offline states
    Purposeful copy and retry actions; no blank screens.
11. UX & Visual Direction
    Simple, calm, finance-oriented UI. Avoid looking like a payment app because no money moves through Hisab Kitab.
    Large readable balance, clear counterparty name, and explicit direction text. Never rely on color alone to communicate who owes whom.
    Use Indian currency formatting for INR (for example ₹45,000.00 or ₹45,000 depending selected precision policy). Keep stored value in paise.
    Support system light/dark theme if low-cost; otherwise ship an accessible light theme first, with architecture ready for theming.
    Minimum touch targets and accessible labels. Respect dynamic text as far as practical.
    Every destructive action requires clear confirmation. Reversal copy must explain that history remains visible.
    Dates display in device locale/timezone but remain stored in UTC.
12. Client Code Organization
    /app Expo Router routes /src  /components Reusable UI primitives  /features  /auth  /home  /ledgers  /transactions  /invites  /profile  /lib  /supabase Client setup + generated DB types  /query Query client + keys  /validation Zod schemas  /format currency/date formatting  /hooks  /types /supabase  /migrations Ordered SQL migrations  /seed Local/dev seed only  /tests SQL/RLS tests if supported /tests Unit/integration tests /docs Architecture, setup, release, decisions .env.example public-safe environment variable names only
    Prefer feature-local components and hooks. Keep business/accounting rules in pure functions plus database constraints/RPCs so they can be tested independently of screens.
13. Environment & Secret Management
    Provide .env.example with Supabase URL and anon/public key variable names. Never commit real secrets.
    The service-role key must never be embedded in a mobile binary.
    Use separate Supabase projects or clearly separated environments for development/staging/production when deployment begins.
    Build-time environment selection must be explicit. Production builds must not accidentally point to development data.
    Document all third-party configuration steps in README and docs/DEPLOYMENT.md.
14. Error Handling, Concurrency & Idempotency
    All mutation buttons disable while submitting and handle retry without duplicate financial entries.
    Use client-generated idempotency keys or server-enforced unique request identifiers for create/confirm/reversal mutations where duplicate taps/retries are plausible.
    Transaction confirmation/rejection must check the current status in the same atomic database operation.
    If two devices act on the same pending entry, exactly one valid state transition wins; the other receives a safe “already handled” response.
    Realtime events are hints for UI refresh, not the source of truth. Refetch authoritative rows after important mutations.
    Use clear user-facing errors and structured internal error codes; do not expose raw SQL/auth exceptions.
15. Testing Requirements
    Unit tests - mandatory ledger math
    A gives B 40,000 => B owes A 40,000.
    B gives A 5,000 => remaining B owes A 35,000.
    A gives B another 10,000 => remaining B owes A 45,000.
    Repayment greater than outstanding crosses through zero correctly; direction flips rather than blocking it.
    Pending/rejected/cancelled transactions do not affect official balance.
    Reversal neutralizes the target transaction exactly once.
    Amounts never use floating point; paise conversion/formatting is exact.
    Integration / security tests
    User A and B can read their ledger; unrelated User C cannot.
    Creator cannot confirm their own pending transaction.
    Counterparty can confirm/reject only while pending.
    Confirmed transaction cannot be directly deleted or semantically edited by client.
    Expired/reused/self invite is rejected.
    Duplicate invite acceptance does not create duplicate ledgers.
    Repeated create request with same idempotency key cannot create duplicate transaction.
    End-to-end smoke flow
    Create A and B → connect via invite → A records ₹40,000 given to B → B confirms → both show B owes A ₹40,000 → B records ₹5,000 given to A → A confirms → both show ₹35,000 → A records ₹10,000 to B → B confirms → both show ₹45,000 → verify chronological history and sign-out/sign-in persistence.
16. Production Readiness Checklist
    ☐ No TypeScript errors; lint clean; automated tests pass.
    ☐ Database migrations can initialize a clean environment deterministically.
    ☐ RLS enabled and tested on all exposed tables.
    ☐ No service-role/admin secrets in repository or mobile bundle.
    ☐ Auth recovery and session expiration are handled.
    ☐ App has loading, empty, error, offline, and retry states.
    ☐ Network mutations are idempotent or duplicate-safe.
    ☐ Crash/error reporting abstraction configured without sensitive payload logging.
    ☐ Privacy policy and terms URLs/config placeholders documented before store submission.
    ☐ Account deletion path exists or is clearly implemented per chosen authentication/store requirements.
    ☐ App icon, splash assets, bundle/package identifiers, versioning, and environment configs are documented.
    ☐ Android and iOS release builds can be produced through EAS; debug-only behavior is disabled in production.
    ☐ README contains exact local setup, Supabase setup/migrations, test commands, and build commands.
    ☐ No demo credentials or seed users in production configuration.
    ☐ Dependencies are locked; known critical vulnerabilities are reviewed before release.
17. Documentation Codex Must Create
    README.md — overview, prerequisites, local setup, environment variables, run/test/build commands.
    docs/ARCHITECTURE.md — components, data flow, ledger sign convention, transaction state machine, security boundaries.
    docs/DATABASE.md — tables, constraints, indexes, RLS policies, RPCs, migration workflow.
    docs/PRODUCT_RULES.md — exact user-facing balance semantics and all transaction rules.
    docs/TESTING.md — unit, integration/RLS, E2E strategy and commands.
    docs/DEPLOYMENT.md — Supabase environments, EAS configuration, Android/iOS build/release checklist.
    docs/DECISIONS.md — short ADR-style log for notable choices or deviations from this specification.
    docs/FUTURE.md — non-MVP ideas only; no speculative features should leak into MVP implementation.
18. Future-Friendly Extension Points (Do Not Implement Yet)
    Multiple currencies by creating a separate ledger per currency or adding currency-aware aggregation rules.
    Group/shared household ledgers.
    Attachments/receipts via object storage.
    Friendly reminders and scheduled notifications.
    Export to CSV/PDF.
    Settlement requests/payment deep-links (without becoming a custody/payment processor unless intentionally designed).
    Optional trusted-contact auto-confirmation.
    Local nickname/address-book mapping without uploading the entire contact list.
    Web companion dashboard.
19. Definition of Done / Acceptance Criteria
    Two independently authenticated users can connect and share exactly one ledger.
    Both see the same confirmed transaction history and mathematically identical outstanding position from opposite perspectives.
    The ₹40,000 → ₹5,000 return → ₹10,000 additional example ends at ₹45,000 owed by the receiver to the giver.
    A user can maintain independent ledgers with multiple different people.
    No unrelated user can read or mutate another pair’s ledger through direct client/API attempts.
    Confirmed history cannot be silently rewritten; corrections are auditable.
    App survives logout/login and refresh without losing server-backed data.
    All required tests and quality checks pass from documented commands.
    A fresh developer can clone the repo, configure Supabase using the docs, run migrations, start the app, and execute the test suite.
    Release configuration is present so the project can progress to App Store / Play Store submission without architectural rework.
20. MASTER PROMPT FOR CODEX
    Paste this entire document into the repository as docs/HISAB_KITAB_SPEC.md (or provide it to Codex as context), then give Codex the instruction below. The specification is authoritative for product behavior.
    You are the lead engineer responsible for building the complete Hisab Kitab MVP described in the attached/specification document. Treat the specification as the source of truth.  GOAL Build a production-oriented iOS/Android mobile application from scratch using React Native + Expo + TypeScript and Supabase/PostgreSQL. The result must be a maintainable repository that can be run locally, tested, and prepared for store release.  WORKING RULES 1. First read the entire specification. Do not start coding after reading only the first sections. 2. Inspect the repository. If it is empty, initialize it cleanly. If files already exist, preserve intentional work and document conflicts. 3. Create a short implementation plan in docs/IMPLEMENTATION_PLAN.md and a task checklist in docs/STATUS.md. Then implement; do not stop after planning. 4. Implement vertical slices in a safe order: project foundation -> Supabase schema/migrations/RLS -> auth -> invite/ledger creation -> transaction lifecycle -> balance/history UI -> realtime refresh -> settings/account lifecycle -> tests -> release/documentation hardening. 5. Keep the accounting model exactly deterministic. Money is BIGINT minor units; never use floating point. Confirmed append-only ledger entries are the source of truth. 6. Never put the Supabase service-role key or any admin secret in the mobile app. 7. Enforce authorization in PostgreSQL/RLS/server-side functions, not only in UI code. 8. Use migrations for every schema/policy/function change. Do not make undocumented manual database changes. 9. Write tests while implementing. At minimum, include all ledger-math and RLS/authorization cases from the specification. 10. Avoid unnecessary frameworks, microservices, abstraction layers, or premature optimization. Simplicity is a production feature. 11. Keep UI polished but minimal. Prioritize correctness and clear “you owe / owes you / settled” language over decoration. 12. When a requirement is underspecified, choose the simplest secure implementation consistent with the architecture and record the choice in docs/DECISIONS.md. Do not invent large features. 13. Do not mark a task complete if it is mocked, hard-coded, bypasses RLS, or lacks the required failure states. 14. At the end, run formatting, lint, typecheck, unit/integration tests, and any feasible Expo build/config checks. Fix failures. 15. Update README.md, docs/STATUS.md, and deployment documentation with the exact final commands and any external setup a human must perform.  DELIVERABLE A functioning repository containing the mobile application, Supabase migrations and policies/functions, tests, generated/safe DB types as appropriate, environment example, and all documentation required by the specification. Finish with a concise implementation report listing completed features, test results, known limitations, and the exact remaining manual steps for connecting production Supabase/EAS/store credentials. Do not claim a store deployment occurred unless credentials were actually supplied and the deployment was executed.
21. Suggested Codex Milestones (for reliability)
    Although Codex can receive the master prompt once, a complex autonomous run is more reliable if STATUS.md is used as a checkpoint. Codex should continue through these milestones without requiring product re-clarification:
    M0 — repo initialization, lint/typecheck/test harness, env handling, documentation skeleton.
    M1 — database migrations, RLS, RPCs, generated types, local seed/testing support.
    M2 — auth/session/profile flows.
    M3 — invite acceptance and unique pair ledger creation.
    M4 — pending/confirm/reject/cancel/reversal transaction engine + unit/RLS tests.
    M5 — home, ledger detail, add-entry, transaction detail UI; exact balance wording.
    M6 — realtime refresh, resilient loading/errors/offline-read behavior.
    M7 — settings/account deletion path, observability hooks, privacy/legal placeholders.
    M8 — E2E smoke test, release configuration, docs audit, final quality gate.
22. Final Engineering Notes
    The hardest part of this small app is not the screen count; it is preserving one trustworthy shared financial history across two users. Keep the data model append-only after confirmation, permissions database-enforced, calculations exact, and wording explicit. That gives Hisab Kitab a small MVP surface while leaving strong foundations for reminders, exports, groups, attachments, and other future features.
