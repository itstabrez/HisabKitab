import { Redirect } from "expo-router";

import { Screen } from "@/components/Screen";
import { LoadingState } from "@/components/States";
import { useAuth } from "@/features/auth/AuthProvider";
import { HomeScreen } from "@/features/home/HomeScreen";

export default function IndexRoute() {
  const { loading, session } = useAuth();

  if (loading) {
    return (
      <Screen>
        <LoadingState label="Restoring your session" />
      </Screen>
    );
  }

  if (!session) {
    return <Redirect href="/sign-in" />;
  }

  return <HomeScreen />;
}
