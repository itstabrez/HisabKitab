export type LedgerOverview = {
  balance_for_user_a: number;
  counterparty_display_name: string;
  counterparty_id: string;
  currency: string;
  last_transaction_at: string | null;
  ledger_id: string;
  pending_count: number;
  user_a_id: string;
  user_b_id: string;
};

export type LedgerDetail = Omit<
  LedgerOverview,
  "last_transaction_at" | "pending_count"
>;
