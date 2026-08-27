import { router } from "expo-router";
import { useState } from "react";
import { StyleSheet, Text } from "react-native";

import { Button } from "@/components/Button";
import { Screen } from "@/components/Screen";
import { ErrorState } from "@/components/States";
import { TextField } from "@/components/TextField";
import { getAuthRedirectTo } from "@/lib/supabase/authRedirect";
import { supabase } from "@/lib/supabase/client";
import { recoverySchema } from "@/lib/validation/schemas";

export function RecoveryScreen() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function submit() {
    setError(null);
    setMessage(null);
    const parsed = recoverySchema.safeParse({ email });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Enter your email.");
      return;
    }

    setSubmitting(true);
    const { error: authError } = await supabase.auth.resetPasswordForEmail(
      parsed.data.email,
      { redirectTo: getAuthRedirectTo() },
    );
    setSubmitting(false);

    if (authError) {
      setError(authError.message);
      return;
    }

    setMessage("Recovery email sent if the account exists.");
  }

  return (
    <Screen>
      <Text style={styles.title}>Recover access</Text>
      {error ? <ErrorState message={error} /> : null}
      {message ? <Text style={styles.success}>{message}</Text> : null}
      <TextField
        autoCapitalize="none"
        keyboardType="email-address"
        label="Email"
        onChangeText={setEmail}
        value={email}
      />
      <Button
        disabled={submitting}
        label={submitting ? "Sending" : "Send recovery email"}
        onPress={submit}
      />
      <Button
        label="Back to sign in"
        onPress={() => router.replace("/sign-in")}
        variant="secondary"
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: {
    color: "#18221d",
    fontSize: 32,
    fontWeight: "900",
    marginTop: 24,
  },
  success: {
    borderRadius: 8,
    backgroundColor: "#ecfdf5",
    color: "#166534",
    fontSize: 14,
    fontWeight: "700",
    padding: 14,
  },
});
