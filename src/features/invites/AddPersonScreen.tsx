import { useMutation } from "@tanstack/react-query";
import * as Clipboard from "expo-clipboard";
import { router } from "expo-router";
import { useState } from "react";
import { Alert, StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/Button";
import { OfflineBanner } from "@/components/OfflineBanner";
import { Screen } from "@/components/Screen";
import { ErrorState } from "@/components/States";
import { TextField } from "@/components/TextField";
import { queryClient } from "@/lib/query/client";
import { queryKeys } from "@/lib/query/keys";
import { inviteCodeSchema } from "@/lib/validation/schemas";
import { acceptInvite, createInvite, CreatedInvite } from "./api";

export function AddPersonScreen() {
  const [label, setLabel] = useState("");
  const [token, setToken] = useState("");
  const [createdInvite, setCreatedInvite] = useState<CreatedInvite | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);

  const createMutation = useMutation({
    mutationFn: () => createInvite(label),
    onError: (err) => setError((err as Error).message),
    onSuccess: (invite) => {
      setError(null);
      setCreatedInvite(invite);
    },
  });

  const acceptMutation = useMutation({
    mutationFn: () => {
      const parsed = inviteCodeSchema.safeParse({ token });
      if (!parsed.success) {
        throw new Error(
          parsed.error.issues[0]?.message ?? "Enter an invite code.",
        );
      }

      return acceptInvite(parsed.data.token);
    },
    onError: (err) => setError((err as Error).message),
    onSuccess: async (ledgerId) => {
      setError(null);
      await queryClient.invalidateQueries({ queryKey: queryKeys.ledgers });
      router.replace(`/ledger/${ledgerId}`);
    },
  });

  const deepLink = createdInvite
    ? `hisaabkitab://invite/${createdInvite.token}`
    : null;

  async function copyToClipboard(value: string, label: string) {
    await Clipboard.setStringAsync(value);
    Alert.alert("Copied", `${label} copied to clipboard.`);
  }

  return (
    <Screen>
      <OfflineBanner />
      <Text style={styles.title}>Add Person</Text>
      {error ? <ErrorState message={error} /> : null}

      <View style={styles.panel}>
        <Text style={styles.sectionTitle}>Create invite</Text>
        <TextField
          label="Invite label"
          onChangeText={setLabel}
          placeholder="Optional"
          value={label}
        />
        <Button
          disabled={createMutation.isPending}
          label={
            createMutation.isPending ? "Creating invite" : "Create invite code"
          }
          onPress={() => createMutation.mutate()}
        />
        {createdInvite ? (
          <View style={styles.inviteBox}>
            <View style={styles.copyBlock}>
              <Text style={styles.meta}>Sharing code</Text>
              <Text selectable style={styles.code}>
                {createdInvite.token}
              </Text>
              <Button
                label="Copy sharing code"
                onPress={() =>
                  copyToClipboard(createdInvite.token, "Sharing code")
                }
                style={styles.copyButton}
                variant="secondary"
              />
            </View>
            {deepLink ? (
              <View style={styles.copyBlock}>
                <Text style={styles.meta}>Deep link</Text>
                <Text selectable style={styles.linkText}>
                  {deepLink}
                </Text>
                <Button
                  label="Copy deep link"
                  onPress={() => copyToClipboard(deepLink, "Deep link")}
                  style={styles.copyButton}
                  variant="secondary"
                />
              </View>
            ) : null}
            <Text style={styles.meta}>
              Expires: {new Date(createdInvite.expires_at).toLocaleString()}
            </Text>
          </View>
        ) : null}
      </View>

      <View style={styles.panel}>
        <Text style={styles.sectionTitle}>Accept invite</Text>
        <TextField
          autoCapitalize="none"
          label="Invite code"
          onChangeText={setToken}
          placeholder="Paste code"
          value={token}
        />
        <Button
          disabled={acceptMutation.isPending}
          label={
            acceptMutation.isPending ? "Accepting invite" : "Accept invite"
          }
          onPress={() => acceptMutation.mutate()}
          variant="secondary"
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: {
    color: "#18221d",
    fontSize: 32,
    fontWeight: "900",
  },
  panel: {
    gap: 12,
  },
  sectionTitle: {
    color: "#18221d",
    fontSize: 20,
    fontWeight: "800",
  },
  inviteBox: {
    borderRadius: 8,
    borderColor: "#cfd8cf",
    borderWidth: 1,
    backgroundColor: "#ffffff",
    gap: 8,
    padding: 14,
  },
  copyBlock: {
    gap: 8,
  },
  copyButton: {
    alignSelf: "flex-start",
    minHeight: 44,
    paddingHorizontal: 14,
  },
  code: {
    color: "#18221d",
    fontSize: 18,
    fontWeight: "900",
  },
  linkText: {
    color: "#18221d",
    fontSize: 13,
    fontWeight: "700",
  },
  meta: {
    color: "#58645d",
    fontSize: 13,
  },
});
