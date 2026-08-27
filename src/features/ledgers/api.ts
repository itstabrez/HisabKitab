import { supabase } from "@/lib/supabase/client";
import type { LedgerDetail, LedgerOverview } from "./types";

export async function fetchLedgers() {
  const { data, error } = await supabase
    .from("ledger_overview")
    .select("*")
    .order("last_transaction_at", { ascending: false, nullsFirst: false });

  if (error) {
    throw error;
  }

  return (data ?? []) as LedgerOverview[];
}

export async function fetchLedgerDetail(ledgerId: string) {
  const { data, error } = await supabase.rpc("get_ledger_detail", {
    p_ledger_id: ledgerId,
  });

  if (error) {
    throw error;
  }

  if (!data?.[0]) {
    throw new Error("Ledger not found.");
  }

  return data[0] as LedgerDetail;
}
