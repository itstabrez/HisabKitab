import { useMutation, useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { Alert, StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/Button";
import { Screen } from "@/components/Screen";
import { ErrorState, LoadingState } from "@/components/States";
import { useAuth } from "@/features/auth/AuthProvider";
import { formatMoney } from "@/lib/format/currency";
import { formatDateTime } from "@/lib/format/date";
import { queryClient } from "@/lib/query/client";
import { queryKeys } from "@/lib/query/keys";
import { friendlySupabaseError } from "@/lib/supabase/errors";
import {
  approveTransactionDelete,
  cancelTransaction,
  confirmTransaction,
  fetchPendingTransactionDeleteRequest,
  fetchTransaction,
  rejectTransaction,
  rejectTransactionDelete,
  requestTransactionDelete,
  reverseTransaction,
} from "./api";

export function TransactionDetailScreen() {
  const { transactionId } = useLocalSearchParams<{ transactionId: string }>();
  const { user } = useAuth();
  const { data, error, isLoading } = useQuery({
    enabled: Boolean(transactionId),
    queryFn: () => fetchTransaction(transactionId),
    queryKey: queryKeys.transaction(transactionId),
  });
  const deleteRequestQuery = useQuery({
    enabled: Boolean(transactionId && data),
    queryFn: () => fetchPendingTransactionDeleteRequest(transactionId),
    queryKey: queryKeys.transactionDeleteRequest(transactionId),
  });

  const mutation = useMutation({
    mutationFn: async (
      action:
        | "confirm"
        | "reject"
        | "cancel"
        | "reverse"
        | "request-delete"
        | "approve-delete"
        | "reject-delete",
    ) => {
      if (!data) throw new Error("Transaction not loaded.");
      if (action === "confirm") return confirmTransaction(data.id);
      if (action === "reject") return rejectTransaction(data.id);
      if (action === "cancel") return cancelTransaction(data.id);
      if (action === "request-delete") return requestTransactionDelete(data.id);
      if (action === "approve-delete") return approveTransactionDelete(data.id);
      if (action === "reject-delete") return rejectTransactionDelete(data.id);
      return reverseTransaction(data.id, "Correction reversal");
    },
    onError: (err) =>
      Alert.alert("Could not update entry", (err as Error).message),
    onSuccess: async (_result, action) => {
      if (!data) return;
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: queryKeys.transaction(transactionId),
        }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.transactionDeleteRequest(transactionId),
        }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.transactions(data.ledger_id),
        }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.ledger(data.ledger_id),
        }),
        queryClient.invalidateQueries({ queryKey: queryKeys.ledgers }),
      ]);
      if (
        action === "approve-delete" ||
        action === "confirm" ||
        action === "reject" ||
        action === "cancel" ||
        action === "reverse"
      ) {
        router.back();
      }
    },
  });

  if (isLoading) {
    return (
      <Screen>
        <LoadingState />
      </Screen>
    );
  }

  if (error || !data) {
    return (
      <Screen>
        <ErrorState
          message={
            error
              ? friendlySupabaseError(error)
              : "Could not load transaction."
          }
        />
      </Screen>
    );
  }

  const createdByMe = data.created_by === user?.id;
  const fromMe = data.from_user_id === user?.id;
  const canCounterpartyAct = data.status === "PENDING" && !createdByMe;
  const canCancel = data.status === "PENDING" && createdByMe;
  const canReverse = data.status === "CONFIRMED" && !data.reversal_of_id;
  const deleteRequest = deleteRequestQuery.data;
  const deleteRequestedByMe = deleteRequest?.requested_by === user?.id;
  const canRequestDelete = !deleteRequestQuery.isLoading && !deleteRequest;
  const canApproveDelete = Boolean(deleteRequest && !deleteRequestedByMe);
  const canCancelDeleteRequest = Boolean(deleteRequest && deleteRequestedByMe);

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={styles.status}>{data.status}</Text>
        <Text style={styles.title}>{fromMe ? "You gave" : "You received"}</Text>
        <Text style={styles.amount}>
          {formatMoney(data.amount_minor, data.currency)}
        </Text>
      </View>

      <View style={styles.panel}>
        <Text style={styles.label}>Occurred</Text>
        <Text style={styles.value}>{formatDateTime(data.occurred_at)}</Text>
        <Text style={styles.label}>Created</Text>
        <Text style={styles.value}>{formatDateTime(data.created_at)}</Text>
        <Text style={styles.label}>Note</Text>
        <Text style={styles.value}>{data.note || "No note"}</Text>
        {data.reversal_of_id ? (
          <>
            <Text style={styles.label}>Reverses</Text>
            <Text style={styles.value}>{data.reversal_of_id}</Text>
          </>
        ) : null}
      </View>

      {canCounterpartyAct ? (
        <View style={styles.row}>
          <Button
            disabled={mutation.isPending}
            label="Confirm"
            onPress={() => mutation.mutate("confirm")}
            style={styles.rowButton}
          />
          <Button
            disabled={mutation.isPending}
            label="Reject"
            onPress={() => mutation.mutate("reject")}
            variant="secondary"
            style={styles.rowButton}
          />
        </View>
      ) : null}
      {canCancel ? (
        <Button
          disabled={mutation.isPending}
          label="Cancel pending entry"
          onPress={() => mutation.mutate("cancel")}
          variant="danger"
        />
      ) : null}
      {canReverse ? (
        <Button
          disabled={mutation.isPending}
          label="Create correction reversal"
          onPress={() =>
            Alert.alert(
              "Create reversal",
              "History remains visible and a new correction entry will neutralize this confirmed entry.",
              [
                { text: "Keep entry", style: "cancel" },
                {
                  text: "Create reversal",
                  style: "destructive",
                  onPress: () => mutation.mutate("reverse"),
                },
              ],
            )
          }
          variant="danger"
        />
      ) : null}
      {canRequestDelete ? (
        <Button
          disabled={mutation.isPending}
          label="Request permanent deletion"
          onPress={() =>
            Alert.alert(
              "Request permanent deletion",
              "The other person must approve before this entry is deleted completely.",
              [
                { text: "Keep entry", style: "cancel" },
                {
                  text: "Request deletion",
                  style: "destructive",
                  onPress: () => mutation.mutate("request-delete"),
                },
              ],
            )
          }
          variant="danger"
        />
      ) : null}
      {canApproveDelete ? (
        <View style={styles.panel}>
          <Text style={styles.label}>Deletion requested</Text>
          <Text style={styles.value}>
            The other person asked to delete this entry completely.
          </Text>
          <View style={styles.row}>
            <Button
              disabled={mutation.isPending}
              label="Approve delete"
              onPress={() =>
                Alert.alert(
                  "Delete permanently",
                  "This removes the entry from both ledgers and recalculates the balance.",
                  [
                    { text: "Keep entry", style: "cancel" },
                    {
                      text: "Delete",
                      style: "destructive",
                      onPress: () => mutation.mutate("approve-delete"),
                    },
                  ],
                )
              }
              style={styles.rowButton}
              variant="danger"
            />
            <Button
              disabled={mutation.isPending}
              label="Reject"
              onPress={() => mutation.mutate("reject-delete")}
              style={styles.rowButton}
              variant="secondary"
            />
          </View>
        </View>
      ) : null}
      {canCancelDeleteRequest ? (
        <View style={styles.panel}>
          <Text style={styles.label}>Deletion requested</Text>
          <Text style={styles.value}>
            Waiting for the other person to approve permanent deletion.
          </Text>
          <Button
            disabled={mutation.isPending}
            label="Cancel delete request"
            onPress={() => mutation.mutate("reject-delete")}
            variant="secondary"
          />
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: 6,
  },
  status: {
    color: "#31523d",
    fontSize: 14,
    fontWeight: "900",
  },
  title: {
    color: "#18221d",
    fontSize: 30,
    fontWeight: "900",
  },
  amount: {
    color: "#18221d",
    fontSize: 40,
    fontWeight: "900",
  },
  panel: {
    borderRadius: 8,
    borderColor: "#d9e1d9",
    borderWidth: 1,
    backgroundColor: "#ffffff",
    gap: 6,
    padding: 16,
  },
  label: {
    color: "#58645d",
    fontSize: 13,
    fontWeight: "800",
  },
  value: {
    color: "#18221d",
    fontSize: 16,
    marginBottom: 8,
  },
  row: {
    flexDirection: "row",
    gap: 10,
  },
  rowButton: {
    flex: 1,
  },
});
