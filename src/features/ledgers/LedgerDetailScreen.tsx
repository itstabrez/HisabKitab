import { useMutation, useQuery } from "@tanstack/react-query";
import { Link, router, useLocalSearchParams } from "expo-router";
import { useEffect } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/Button";
import { OfflineBanner } from "@/components/OfflineBanner";
import { Screen } from "@/components/Screen";
import { EmptyState, ErrorState, LoadingState } from "@/components/States";
import { useAuth } from "@/features/auth/AuthProvider";
import { formatMoney } from "@/lib/format/currency";
import { formatDateTime } from "@/lib/format/date";
import { describeBalanceWithCounterparty } from "@/lib/ledger/math";
import { queryClient } from "@/lib/query/client";
import { queryKeys } from "@/lib/query/keys";
import { supabase } from "@/lib/supabase/client";
import { friendlySupabaseError } from "@/lib/supabase/errors";
import { fetchLedgerDetail } from "./api";
import {
  cancelTransaction,
  confirmTransaction,
  fetchTransactions,
  rejectTransaction,
} from "../transactions/api";

export function LedgerDetailScreen() {
  const { ledgerId } = useLocalSearchParams<{ ledgerId: string }>();
  const { user } = useAuth();

  const ledgerQuery = useQuery({
    enabled: Boolean(ledgerId),
    queryFn: () => fetchLedgerDetail(ledgerId),
    queryKey: queryKeys.ledger(ledgerId),
  });
  const transactionsQuery = useQuery({
    enabled: Boolean(ledgerId),
    queryFn: () => fetchTransactions(ledgerId),
    queryKey: queryKeys.transactions(ledgerId),
  });

  useEffect(() => {
    if (!ledgerId) {
      return;
    }

    const channel = supabase
      .channel(`ledger:${ledgerId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "transactions",
          filter: `ledger_id=eq.${ledgerId}`,
        },
        () => {
          queryClient.invalidateQueries({
            queryKey: queryKeys.ledger(ledgerId),
          });
          queryClient.invalidateQueries({
            queryKey: queryKeys.transactions(ledgerId),
          });
          queryClient.invalidateQueries({ queryKey: queryKeys.ledgers });
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [ledgerId]);

  const actionMutation = useMutation({
    mutationFn: async ({
      id,
      action,
    }: {
      id: string;
      action: "confirm" | "reject" | "cancel";
    }) => {
      if (action === "confirm") return confirmTransaction(id);
      if (action === "reject") return rejectTransaction(id);
      return cancelTransaction(id);
    },
    onError: (err) =>
      Alert.alert("Could not update entry", (err as Error).message),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.ledger(ledgerId) }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.transactions(ledgerId),
        }),
        queryClient.invalidateQueries({ queryKey: queryKeys.ledgers }),
      ]);
    },
  });

  if (ledgerQuery.isLoading || transactionsQuery.isLoading) {
    return (
      <Screen>
        <LoadingState />
      </Screen>
    );
  }

  if (ledgerQuery.error || transactionsQuery.error || !ledgerQuery.data) {
    return (
      <Screen>
        <ErrorState
          message={
            ledgerQuery.error
              ? friendlySupabaseError(ledgerQuery.error)
              : transactionsQuery.error
                ? friendlySupabaseError(transactionsQuery.error)
                : "Could not load ledger."
          }
        />
      </Screen>
    );
  }

  const ledger = ledgerQuery.data;
  const balance = describeBalanceWithCounterparty({
    balanceForUserA: BigInt(ledger.balance_for_user_a),
    counterpartyName: ledger.counterparty_display_name,
    userAId: ledger.user_a_id,
    userBId: ledger.user_b_id,
    viewerId: user?.id ?? "",
  });
  const transactions = transactionsQuery.data ?? [];
  const pending = transactions.filter((entry) => entry.status === "PENDING");
  const confirmed = transactions.filter(
    (entry) => entry.status === "CONFIRMED",
  );

  return (
    <Screen>
      <OfflineBanner />
      <View style={styles.balancePanel}>
        <Text style={styles.counterparty}>
          {ledger.counterparty_display_name}
        </Text>
        <Text style={styles.balanceLabel}>{balance.label}</Text>
        <Text style={styles.balanceAmount}>
          {formatMoney(balance.amountMinor, ledger.currency)}
        </Text>
      </View>

      <Button
        label="Add Entry"
        onPress={() => router.push(`/ledger/${ledgerId}/add-entry`)}
      />

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Pending</Text>
        {pending.length === 0 ? (
          <EmptyState title="No pending entries" />
        ) : null}
        {pending.map((entry) => {
          const createdByMe = entry.created_by === user?.id;
          const fromMe = entry.from_user_id === user?.id;

          return (
            <View key={entry.id} style={styles.entry}>
              <Text style={styles.entryTitle}>
                {fromMe ? "You gave" : "You received"}{" "}
                {formatMoney(entry.amount_minor, entry.currency)}
              </Text>
              <Text style={styles.meta}>
                {formatDateTime(entry.occurred_at)}
              </Text>
              {entry.note ? (
                <Text style={styles.note}>{entry.note}</Text>
              ) : null}
              <View style={styles.row}>
                {createdByMe ? (
                  <Button
                    disabled={actionMutation.isPending}
                    label="Cancel"
                    onPress={() =>
                      actionMutation.mutate({ action: "cancel", id: entry.id })
                    }
                    variant="danger"
                    style={styles.smallButton}
                  />
                ) : (
                  <>
                    <Button
                      disabled={actionMutation.isPending}
                      label="Confirm"
                      onPress={() =>
                        actionMutation.mutate({
                          action: "confirm",
                          id: entry.id,
                        })
                      }
                      style={styles.smallButton}
                    />
                    <Button
                      disabled={actionMutation.isPending}
                      label="Reject"
                      onPress={() =>
                        actionMutation.mutate({
                          action: "reject",
                          id: entry.id,
                        })
                      }
                      variant="secondary"
                      style={styles.smallButton}
                    />
                  </>
                )}
              </View>
            </View>
          );
        })}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>History</Text>
        {confirmed.length === 0 ? (
          <EmptyState title="No confirmed entries" />
        ) : null}
        {confirmed.map((entry) => {
          const fromMe = entry.from_user_id === user?.id;

          return (
            <Link key={entry.id} href={`/transaction/${entry.id}`} asChild>
              <Pressable style={styles.entry}>
                <Text style={styles.entryTitle}>
                  {fromMe ? "You gave" : "You received"}{" "}
                  {formatMoney(entry.amount_minor, entry.currency)}
                </Text>
                <Text style={styles.meta}>
                  {formatDateTime(entry.occurred_at)}
                </Text>
                {entry.note ? (
                  <Text style={styles.note}>{entry.note}</Text>
                ) : null}
                {entry.reversal_of_id ? (
                  <Text style={styles.reversal}>Reversal entry</Text>
                ) : null}
              </Pressable>
            </Link>
          );
        })}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  balancePanel: {
    gap: 6,
    paddingVertical: 8,
  },
  counterparty: {
    color: "#31523d",
    fontSize: 16,
    fontWeight: "800",
  },
  balanceLabel: {
    color: "#18221d",
    fontSize: 24,
    fontWeight: "900",
  },
  balanceAmount: {
    color: "#18221d",
    fontSize: 42,
    fontWeight: "900",
  },
  section: {
    gap: 10,
  },
  sectionTitle: {
    color: "#18221d",
    fontSize: 20,
    fontWeight: "900",
  },
  entry: {
    borderRadius: 8,
    borderColor: "#d9e1d9",
    borderWidth: 1,
    backgroundColor: "#ffffff",
    gap: 6,
    padding: 14,
  },
  entryTitle: {
    color: "#18221d",
    fontSize: 17,
    fontWeight: "800",
  },
  meta: {
    color: "#7a857d",
    fontSize: 13,
  },
  note: {
    color: "#34463a",
    fontSize: 14,
  },
  row: {
    flexDirection: "row",
    gap: 10,
  },
  smallButton: {
    flex: 1,
  },
  reversal: {
    color: "#92400e",
    fontSize: 13,
    fontWeight: "800",
  },
});
