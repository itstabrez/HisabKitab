import { useQuery } from "@tanstack/react-query";
import { Link, router } from "expo-router";
import { useEffect } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/Button";
import { OfflineBanner } from "@/components/OfflineBanner";
import { Screen } from "@/components/Screen";
import { EmptyState, ErrorState, LoadingState } from "@/components/States";
import { useAuth } from "@/features/auth/AuthProvider";
import { fetchLedgers } from "@/features/ledgers/api";
import { formatMoney } from "@/lib/format/currency";
import { formatDateTime } from "@/lib/format/date";
import { describeBalanceWithCounterparty } from "@/lib/ledger/math";
import { queryKeys } from "@/lib/query/keys";
import { queryClient } from "@/lib/query/client";
import { supabase } from "@/lib/supabase/client";
import { friendlySupabaseError } from "@/lib/supabase/errors";

export function HomeScreen() {
  const { user } = useAuth();
  const { data, error, isLoading, refetch } = useQuery({
    queryFn: fetchLedgers,
    queryKey: queryKeys.ledgers,
  });

  useEffect(() => {
    const channel = supabase
      .channel("home:ledger-actions")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "transactions" },
        () => queryClient.invalidateQueries({ queryKey: queryKeys.ledgers }),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "transaction_delete_requests" },
        () => queryClient.invalidateQueries({ queryKey: queryKeys.ledgers }),
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  return (
    <Screen>
      <OfflineBanner />
      <View style={styles.header}>
        <View>
          <Text style={styles.kicker}>My Hisab</Text>
          <Text style={styles.title}>People</Text>
        </View>
        <Link href="/settings" asChild>
          <Pressable accessibilityRole="button" style={styles.settingsButton}>
            <Text style={styles.settingsText}>Settings</Text>
          </Pressable>
        </Link>
      </View>

      <Button label="Add Person" onPress={() => router.push("/add-person")} />

      {isLoading ? <LoadingState /> : null}
      {error ? <ErrorState message={friendlySupabaseError(error)} /> : null}
      {!isLoading && !error && data?.length === 0 ? (
        <EmptyState
          title="No shared ledgers yet"
          body="Create an invite code or accept one from someone you know."
        />
      ) : null}

      <View style={styles.list}>
        {data?.map((ledger) => {
          const balance = describeBalanceWithCounterparty({
            balanceForUserA: BigInt(ledger.balance_for_user_a),
            counterpartyName: ledger.counterparty_display_name,
            userAId: ledger.user_a_id,
            userBId: ledger.user_b_id,
            viewerId: user?.id ?? "",
          });

          return (
            <Link
              key={ledger.ledger_id}
              href={`/ledger/${ledger.ledger_id}`}
              asChild
            >
              <Pressable style={styles.card}>
                <View style={styles.cardHeader}>
                  <Text style={styles.name}>
                    {ledger.counterparty_display_name}
                  </Text>
                  {ledger.pending_count > 0 ? (
                    <Text style={styles.badge}>
                      {ledger.pending_count} action
                      {ledger.pending_count === 1 ? "" : "s"}
                    </Text>
                  ) : null}
                </View>
                <Text style={styles.balanceLabel}>{balance.label}</Text>
                <Text style={styles.amount}>
                  {formatMoney(balance.amountMinor, ledger.currency)}
                </Text>
                <Text style={styles.meta}>
                  {ledger.last_transaction_at
                    ? `Last activity ${formatDateTime(ledger.last_transaction_at)}`
                    : "No entries yet"}
                </Text>
              </Pressable>
            </Link>
          );
        })}
      </View>

      <Button label="Refresh" onPress={() => refetch()} variant="secondary" />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  kicker: {
    color: "#31523d",
    fontSize: 15,
    fontWeight: "800",
  },
  title: {
    color: "#18221d",
    fontSize: 34,
    fontWeight: "900",
  },
  settingsButton: {
    minHeight: 44,
    justifyContent: "center",
  },
  settingsText: {
    color: "#31523d",
    fontSize: 15,
    fontWeight: "800",
  },
  list: {
    gap: 12,
  },
  card: {
    borderRadius: 8,
    borderColor: "#d9e1d9",
    borderWidth: 1,
    backgroundColor: "#ffffff",
    gap: 6,
    padding: 16,
  },
  cardHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
  },
  name: {
    color: "#18221d",
    flex: 1,
    fontSize: 18,
    fontWeight: "800",
  },
  badge: {
    borderRadius: 999,
    backgroundColor: "#fef3c7",
    color: "#92400e",
    fontSize: 12,
    fontWeight: "800",
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  balanceLabel: {
    color: "#58645d",
    fontSize: 14,
    fontWeight: "700",
  },
  amount: {
    color: "#18221d",
    fontSize: 28,
    fontWeight: "900",
  },
  meta: {
    color: "#7a857d",
    fontSize: 13,
  },
});
