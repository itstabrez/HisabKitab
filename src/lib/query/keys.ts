export const queryKeys = {
  ledger: (ledgerId: string) => ["ledger", ledgerId] as const,
  ledgers: ["ledgers"] as const,
  profile: ["profile"] as const,
  transaction: (transactionId: string) =>
    ["transaction", transactionId] as const,
  transactionDeleteRequest: (transactionId: string) =>
    ["transaction-delete-request", transactionId] as const,
  transactions: (ledgerId: string) => ["transactions", ledgerId] as const,
};
