import { useMutation } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/Button";
import { OfflineBanner } from "@/components/OfflineBanner";
import { Screen } from "@/components/Screen";
import { ErrorState } from "@/components/States";
import { TextField } from "@/components/TextField";
import { parseMajorToMinor } from "@/lib/format/currency";
import { queryClient } from "@/lib/query/client";
import { queryKeys } from "@/lib/query/keys";
import { addEntrySchema } from "@/lib/validation/schemas";
import { createTransaction } from "./api";

export function AddEntryScreen() {
  const { ledgerId } = useLocalSearchParams<{ ledgerId: string }>();
  const [direction, setDirection] = useState<"GAVE" | "RECEIVED">("GAVE");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () => {
      const occurredAt = new Date().toISOString();
      const parsed = addEntrySchema.safeParse({
        amount,
        direction,
        note,
        occurredAt,
      });
      if (!parsed.success) {
        throw new Error(parsed.error.issues[0]?.message ?? "Check the entry.");
      }

      return createTransaction({
        amountMinor: parseMajorToMinor(parsed.data.amount),
        direction: parsed.data.direction,
        ledgerId,
        note: parsed.data.note,
        occurredAt,
      });
    },
    onError: (err) => setError((err as Error).message),
    onSuccess: async () => {
      setError(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.ledger(ledgerId) }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.transactions(ledgerId),
        }),
        queryClient.invalidateQueries({ queryKey: queryKeys.ledgers }),
      ]);
      Alert.alert(
        "Entry added",
        "It is waiting for the other person to confirm.",
      );
      router.back();
    },
  });

  return (
    <Screen>
      <OfflineBanner />
      <Text style={styles.title}>Add Entry</Text>
      {error ? <ErrorState message={error} /> : null}

      <View style={styles.segment}>
        <Pressable
          accessibilityRole="button"
          onPress={() => setDirection("GAVE")}
          style={[
            styles.segmentButton,
            direction === "GAVE" && styles.segmentActive,
          ]}
        >
          <Text
            style={[
              styles.segmentText,
              direction === "GAVE" && styles.segmentActiveText,
            ]}
          >
            I gave money
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => setDirection("RECEIVED")}
          style={[
            styles.segmentButton,
            direction === "RECEIVED" && styles.segmentActive,
          ]}
        >
          <Text
            style={[
              styles.segmentText,
              direction === "RECEIVED" && styles.segmentActiveText,
            ]}
          >
            I received money
          </Text>
        </Pressable>
      </View>

      <TextField
        keyboardType="decimal-pad"
        label="Amount in rupees"
        onChangeText={setAmount}
        placeholder="40000"
        value={amount}
      />
      <TextField
        label="Note"
        multiline
        onChangeText={setNote}
        placeholder="Optional"
        value={note}
      />
      <Button
        disabled={mutation.isPending}
        label={mutation.isPending ? "Submitting" : "Submit for confirmation"}
        onPress={() => mutation.mutate()}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: {
    color: "#18221d",
    fontSize: 32,
    fontWeight: "900",
  },
  segment: {
    flexDirection: "row",
    gap: 8,
  },
  segmentButton: {
    flex: 1,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
    borderColor: "#cfd8cf",
    borderWidth: 1,
    backgroundColor: "#ffffff",
    paddingHorizontal: 10,
  },
  segmentActive: {
    backgroundColor: "#31523d",
    borderColor: "#31523d",
  },
  segmentText: {
    color: "#34463a",
    fontSize: 14,
    fontWeight: "800",
    textAlign: "center",
  },
  segmentActiveText: {
    color: "#ffffff",
  },
});
