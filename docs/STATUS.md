# Status

- [x] M0 repo initialization, lint/typecheck/test harness, env handling, documentation skeleton.
- [x] M1 database migrations, RLS, RPCs, local seed/testing placeholders.
- [x] M2 auth/session/profile flows.
- [x] M3 invite acceptance and unique pair ledger creation.
- [x] M4 pending/confirm/reject/cancel/reversal transaction engine and unit tests.
- [x] M5 home, ledger detail, add-entry, transaction detail UI with exact balance wording.
- [x] M6 realtime refresh and offline-read banner.
- [x] M7 settings/account deletion path, privacy/legal placeholders.
- [ ] M8 E2E smoke test against a live Supabase project and release credential validation.

Known external setup: Supabase project credentials, Auth email settings, Realtime publication, EAS credentials, App Store/Play Store accounts.

Latest local verification:

- `npm run typecheck`: passed.
- `npm run lint`: passed.
- `npm test`: passed, 5 ledger math tests.
- `npx expo-doctor`: passed, 21/21 checks.
- `supabase --version`: unavailable on this machine, so migration/RLS SQL was not executed locally.
