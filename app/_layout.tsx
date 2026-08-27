import { QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";

import { AuthProvider } from "@/features/auth/AuthProvider";
import { queryClient } from "@/lib/query/client";

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            contentStyle: { backgroundColor: "#f8faf7" },
            headerBackTitle: "Back",
            headerStyle: { backgroundColor: "#f8faf7" },
            headerTintColor: "#31523d",
            headerTitleStyle: { color: "#18221d" },
          }}
        >
          <Stack.Screen name="index" options={{ headerShown: false }} />
          <Stack.Screen name="sign-in" options={{ headerShown: false }} />
          <Stack.Screen name="sign-up" options={{ title: "Create Account" }} />
          <Stack.Screen name="recovery" options={{ title: "Recover Access" }} />
          <Stack.Screen name="add-person" options={{ title: "Add Person" }} />
          <Stack.Screen name="settings" options={{ title: "Settings" }} />
          <Stack.Screen name="ledger/[ledgerId]" options={{ title: "Ledger" }} />
          <Stack.Screen
            name="ledger/[ledgerId]/add-entry"
            options={{ title: "Add Entry" }}
          />
          <Stack.Screen
            name="transaction/[transactionId]"
            options={{ title: "Entry" }}
          />
        </Stack>
      </AuthProvider>
    </QueryClientProvider>
  );
}
