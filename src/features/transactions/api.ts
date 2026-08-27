import * as Crypto from "expo-crypto";

import { supabase } from "@/lib/supabase/client";
import type { Database } from "@/lib/supabase/database.types";

export type TransactionRow =
  Database["public"]["Tables"]["transactions"]["Row"] & {
    creator_name?: string | null;
    from_name?: string | null;
    to_name?: string | null;
  };

export type TransactionDeleteRequestRow =
  Database["public"]["Tables"]["transaction_delete_requests"]["Row"];

export async function fetchTransactions(ledgerId: string) {
  const { data, error } = await supabase
    .from("transactions")
    .select("*")
    .eq("ledger_id", ledgerId)
    .order("occurred_at", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) {
    throw error;
  }

  return (data ?? []) as TransactionRow[];
}

export async function fetchTransaction(transactionId: string) {
  const { data, error } = await supabase
    .from("transactions")
    .select("*")
    .eq("id", transactionId)
    .single();

  if (error) {
    throw error;
  }

  return data as TransactionRow;
}

export async function fetchPendingTransactionDeleteRequest(
  transactionId: string,
) {
  const { data, error } = await supabase
    .from("transaction_delete_requests")
    .select("*")
    .eq("transaction_id", transactionId)
    .eq("status", "PENDING")
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data as TransactionDeleteRequestRow | null;
}

export async function createTransaction(input: {
  amountMinor: bigint;
  direction: "GAVE" | "RECEIVED";
  ledgerId: string;
  note?: string | null;
  occurredAt: string;
}) {
  const { data, error } = await supabase.rpc("create_transaction", {
    p_amount_minor: Number(input.amountMinor),
    p_direction: input.direction,
    p_idempotency_key: Crypto.randomUUID(),
    p_ledger_id: input.ledgerId,
    p_note: input.note ?? null,
    p_occurred_at: input.occurredAt,
  });

  if (error) {
    throw error;
  }

  return data;
}

export async function confirmTransaction(transactionId: string) {
  const { data, error } = await supabase.rpc("confirm_transaction", {
    p_transaction_id: transactionId,
  });

  if (error) {
    throw error;
  }

  return data;
}

export async function rejectTransaction(transactionId: string) {
  const { data, error } = await supabase.rpc("reject_transaction", {
    p_transaction_id: transactionId,
  });

  if (error) {
    throw error;
  }

  return data;
}

export async function cancelTransaction(transactionId: string) {
  const { data, error } = await supabase.rpc("cancel_transaction", {
    p_transaction_id: transactionId,
  });

  if (error) {
    throw error;
  }

  return data;
}

export async function reverseTransaction(
  transactionId: string,
  note?: string | null,
) {
  const { data, error } = await supabase.rpc("reverse_transaction", {
    p_idempotency_key: Crypto.randomUUID(),
    p_note: note ?? null,
    p_transaction_id: transactionId,
  });

  if (error) {
    throw error;
  }

  return data;
}

export async function requestTransactionDelete(transactionId: string) {
  const { data, error } = await supabase.rpc("request_transaction_delete", {
    p_transaction_id: transactionId,
  });

  if (error) {
    throw error;
  }

  return data;
}

export async function approveTransactionDelete(transactionId: string) {
  const { data, error } = await supabase.rpc("approve_transaction_delete", {
    p_transaction_id: transactionId,
  });

  if (error) {
    throw error;
  }

  return data;
}

export async function rejectTransactionDelete(transactionId: string) {
  const { data, error } = await supabase.rpc("reject_transaction_delete", {
    p_transaction_id: transactionId,
  });

  if (error) {
    throw error;
  }

  return data;
}
