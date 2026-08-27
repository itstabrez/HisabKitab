import { Session, User } from "@supabase/supabase-js";
import * as Linking from "expo-linking";
import {
  createContext,
  PropsWithChildren,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import { getAuthParamsFromUrl } from "@/lib/supabase/authRedirect";
import { supabase } from "@/lib/supabase/client";

type AuthContextValue = {
  loading: boolean;
  session: Session | null;
  user: User | null;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: PropsWithChildren) {
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);

  useEffect(() => {
    let mounted = true;

    async function handleAuthUrl(url: string | null) {
      if (!url) {
        return;
      }

      try {
        const params = getAuthParamsFromUrl(url);

        if (params.error) {
          console.warn(
            `Auth redirect failed: ${params.errorCode ?? params.error}`,
            params.errorDescription,
          );
          return;
        }

        if (params.accessToken && params.refreshToken) {
          await supabase.auth.setSession({
            access_token: params.accessToken,
            refresh_token: params.refreshToken,
          });
        }
      } catch (error) {
        console.warn("Could not parse auth redirect URL.", error);
      }
    }

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) {
        return;
      }
      setSession(data.session);
      setLoading(false);
    });

    Linking.getInitialURL().then(handleAuthUrl);

    const linkingSubscription = Linking.addEventListener("url", ({ url }) => {
      handleAuthUrl(url);
    });

    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setLoading(false);
    });

    return () => {
      mounted = false;
      linkingSubscription.remove();
      data.subscription.unsubscribe();
    };
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      loading,
      session,
      signOut: async () => {
        await supabase.auth.signOut();
      },
      user: session?.user ?? null,
    }),
    [loading, session],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);

  if (!value) {
    throw new Error("useAuth must be used inside AuthProvider.");
  }

  return value;
}
