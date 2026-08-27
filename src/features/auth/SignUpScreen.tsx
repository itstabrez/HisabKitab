import { router } from "expo-router";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/Button";
import { Screen } from "@/components/Screen";
import { ErrorState } from "@/components/States";
import { TextField } from "@/components/TextField";
import { getAuthRedirectTo } from "@/lib/supabase/authRedirect";
import { supabase } from "@/lib/supabase/client";
import { signUpSchema } from "@/lib/validation/schemas";

export function SignUpScreen() {
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function submit() {
    setError(null);
    setMessage(null);
    const parsed = signUpSchema.safeParse({ displayName, email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check your details.");
      return;
    }

    setSubmitting(true);
    const { error: authError } = await supabase.auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
      options: {
        data: {
          display_name: parsed.data.displayName,
        },
        emailRedirectTo: getAuthRedirectTo(),
      },
    });
    setSubmitting(false);

    if (authError) {
      setError(authError.message);
      return;
    }

    setMessage("Account created. Check your email if confirmation is enabled.");
  }

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={styles.title}>Create account</Text>
      </View>
      {error ? <ErrorState message={error} /> : null}
      {message ? <Text style={styles.success}>{message}</Text> : null}
      <TextField
        label="Name"
        onChangeText={setDisplayName}
        value={displayName}
      />
      <TextField
        autoCapitalize="none"
        keyboardType="email-address"
        label="Email"
        onChangeText={setEmail}
        value={email}
      />
      <TextField
        label="Password"
        onChangeText={setPassword}
        secureTextEntry
        value={password}
      />
      <Button
        disabled={submitting}
        label={submitting ? "Creating account" : "Create account"}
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
  header: {
    marginTop: 24,
  },
  title: {
    color: "#18221d",
    fontSize: 32,
    fontWeight: "900",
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
