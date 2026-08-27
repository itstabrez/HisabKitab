# Hisab Kitab

A shared personal money ledger for "I gave", "I received", and "I returned" transactions between two people.

## Prerequisites

- Node.js 22+
- npm
- Expo CLI through `npx expo`
- Supabase CLI for database work

## Setup

```sh
npm install
cp .env.example .env
```

Fill in `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`.

Apply the database migration to a Supabase project:

```sh
supabase db push
```

Run the app:

```sh
npm start
```

Quality checks:

```sh
npm run typecheck
npm run lint
npm test
```

## Product Guarantees

- Confirmed append-only entries are the source of truth.
- Current balance is derived from confirmed transactions.
- Amounts are integer paise.
- Counterparty confirmation is required before an entry affects balance.
- RLS and RPCs enforce shared-ledger authorization.

See `docs/` for architecture, database, testing, deployment, and product rules.
