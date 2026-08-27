# Deployment

Supabase:

1. Create development, staging, and production projects.
2. Enable email/password Auth and configure recovery redirect URLs for `hisabkitab://`.
3. Apply migrations with `supabase db push`.
4. Enable Realtime for `public.transactions`.
5. Put only the URL and anon key in app environment variables.

Expo/EAS:

1. Set `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `EXPO_PUBLIC_APP_ENV`, `EXPO_PUBLIC_PRIVACY_URL`, and `EXPO_PUBLIC_TERMS_URL`.
2. Configure Android package `com.hisabkitab.app` and iOS bundle ID `com.hisabkitab.app`.
3. Run `npx eas build:configure`, then create Android/iOS credentials.
4. Build with explicit profiles such as `development`, `preview`, and `production`.

Do not embed a Supabase service-role key in the app or EAS environment used by the mobile binary.
