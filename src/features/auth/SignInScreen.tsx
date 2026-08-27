import { Link, router } from "expo-router";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/Button";
import { Screen } from "@/components/Screen";
import { ErrorState } from "@/components/States";
import { TextField } from "@/components/TextField";
import { queryClient } from "@/lib/query/client";
import { supabase } from "@/lib/supabase/client";
import { signInSchema } from "@/lib/validation/schemas";

export function SignInScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function submit() {
    setError(null);
    const parsed = signInSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check your details.");
      return;
    }

    setSubmitting(true);
    const { error: authError } = await supabase.auth.signInWithPassword(
      parsed.data,
    );
    setSubmitting(false);

    if (authError) {
      setError(authError.message);
      return;
    }

    queryClient.clear();
    router.replace("/");
  }

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={styles.kicker}>Hisab Kitab</Text>
        <Text style={styles.title}>Sign in</Text>
      </View>
      {error ? <ErrorState message={error} /> : null}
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
        label={submitting ? "Signing in" : "Sign in"}
        onPress={submit}
      />
      <View style={styles.links}>
        <Link href="/sign-up" style={styles.link}>
          Create account
        </Link>
        <Link href="/recovery" style={styles.link}>
          Recover access
        </Link>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: 6,
    marginTop: 24,
  },
  kicker: {
    color: "#31523d",
    fontSize: 16,
    fontWeight: "800",
  },
  title: {
    color: "#18221d",
    fontSize: 34,
    fontWeight: "900",
  },
  links: {
    alignItems: "center",
    gap: 12,
  },
  link: {
    color: "#31523d",
    fontSize: 15,
    fontWeight: "700",
  },
});
