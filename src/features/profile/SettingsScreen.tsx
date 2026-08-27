import { useMutation, useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, Linking, StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/Button";
import { Screen } from "@/components/Screen";
import { ErrorState, LoadingState } from "@/components/States";
import { TextField } from "@/components/TextField";
import { useAuth } from "@/features/auth/AuthProvider";
import { queryClient } from "@/lib/query/client";
import { queryKeys } from "@/lib/query/keys";
import { friendlySupabaseError } from "@/lib/supabase/errors";
import { profileSchema } from "@/lib/validation/schemas";
import { fetchProfile, requestAccountDeletion, updateProfile } from "./api";

export function SettingsScreen() {
  const { signOut } = useAuth();
  const [displayName, setDisplayName] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);

  const profileQuery = useQuery({
    queryFn: fetchProfile,
    queryKey: queryKeys.profile,
  });

  useEffect(() => {
    if (profileQuery.data) {
      setDisplayName(profileQuery.data.display_name);
      setPhone(profileQuery.data.phone ?? "");
    }
  }, [profileQuery.data]);

  const saveMutation = useMutation({
    mutationFn: () => {
      const parsed = profileSchema.safeParse({ displayName, phone });
      if (!parsed.success) {
        throw new Error(
          parsed.error.issues[0]?.message ?? "Check your profile.",
        );
      }
      return updateProfile({
        displayName: parsed.data.displayName,
        phone: parsed.data.phone,
      });
    },
    onError: (err) => setError((err as Error).message),
    onSuccess: async () => {
      setError(null);
      await queryClient.invalidateQueries({ queryKey: queryKeys.profile });
    },
  });

  const deletionMutation = useMutation({
    mutationFn: requestAccountDeletion,
    onError: (err) =>
      Alert.alert("Could not request deletion", (err as Error).message),
    onSuccess: () =>
      Alert.alert(
        "Deletion requested",
        "Your account deletion request is recorded.",
      ),
  });

  if (profileQuery.isLoading) {
    return (
      <Screen>
        <LoadingState />
      </Screen>
    );
  }

  return (
    <Screen>
      <Text style={styles.title}>Settings</Text>
      {error || profileQuery.error ? (
        <ErrorState
          message={error ?? friendlySupabaseError(profileQuery.error)}
        />
      ) : null}
      <TextField
        label="Name"
        onChangeText={setDisplayName}
        value={displayName}
      />
      <TextField
        keyboardType="phone-pad"
        label="Phone"
        onChangeText={setPhone}
        placeholder="Optional"
        value={phone}
      />
      <Button
        disabled={saveMutation.isPending}
        label={saveMutation.isPending ? "Saving" : "Save profile"}
        onPress={() => saveMutation.mutate()}
      />

      <View style={styles.links}>
        <Button
          label="Privacy"
          onPress={() =>
            Linking.openURL(
              process.env.EXPO_PUBLIC_PRIVACY_URL ??
                "https://example.com/privacy",
            )
          }
          variant="secondary"
        />
        <Button
          label="Terms"
          onPress={() =>
            Linking.openURL(
              process.env.EXPO_PUBLIC_TERMS_URL ?? "https://example.com/terms",
            )
          }
          variant="secondary"
        />
      </View>

      <Button
        disabled={deletionMutation.isPending}
        label="Request account deletion"
        onPress={() =>
          Alert.alert(
            "Request account deletion",
            "This records a deletion request for manual processing.",
            [
              { text: "Keep account", style: "cancel" },
              {
                text: "Request deletion",
                style: "destructive",
                onPress: () => deletionMutation.mutate(),
              },
            ],
          )
        }
        variant="danger"
      />
      <Button
        label="Sign out"
        onPress={async () => {
          await signOut();
          queryClient.clear();
          router.replace("/sign-in");
        }}
        variant="secondary"
      />
      <Text style={styles.version}>Version 1.0.0</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: {
    color: "#18221d",
    fontSize: 32,
    fontWeight: "900",
  },
  links: {
    flexDirection: "row",
    gap: 10,
  },
  version: {
    color: "#7a857d",
    fontSize: 13,
    textAlign: "center",
  },
});
