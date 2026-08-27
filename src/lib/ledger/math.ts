export type LedgerMemberSide = "user_a" | "user_b";
export type TransactionStatus =
  "PENDING" | "CONFIRMED" | "CANCELLED" | "REJECTED";

export type LedgerEntry = {
  fromUserId: string;
  toUserId: string;
  amountMinor: bigint;
  status: TransactionStatus;
  reversalOfId?: string | null;
};

export type BalanceDescription = {
  amountMinor: bigint;
  label: string;
  settled: boolean;
};

export function transactionDeltaForUserA(
  entry: LedgerEntry,
  userAId: string,
  userBId: string,
) {
  if (entry.fromUserId === userAId && entry.toUserId === userBId) {
    return entry.amountMinor;
  }

  if (entry.fromUserId === userBId && entry.toUserId === userAId) {
    return -entry.amountMinor;
  }

  throw new Error("Transaction participants must match the ledger pair.");
}

export function deriveBalanceForUserA(
  entries: LedgerEntry[],
  userAId: string,
  userBId: string,
) {
  return entries.reduce((balance, entry) => {
    if (entry.status !== "CONFIRMED") {
      return balance;
    }

    return balance + transactionDeltaForUserA(entry, userAId, userBId);
  }, 0n);
}

export function describeBalanceForViewer({
  balanceForUserA,
  viewerId,
  userAId,
  userBId,
  userAName,
  userBName,
}: {
  balanceForUserA: bigint;
  viewerId: string;
  userAId: string;
  userBId: string;
  userAName: string;
  userBName: string;
}): BalanceDescription {
  if (balanceForUserA === 0n) {
    return { amountMinor: 0n, label: "Settled", settled: true };
  }

  const userBOwesUserA = balanceForUserA > 0n;
  const amountMinor = balanceForUserA < 0n ? -balanceForUserA : balanceForUserA;

  if (viewerId === userAId) {
    return userBOwesUserA
      ? { amountMinor, label: `${userBName} owes you`, settled: false }
      : { amountMinor, label: `You owe ${userBName}`, settled: false };
  }

  if (viewerId === userBId) {
    return userBOwesUserA
      ? { amountMinor, label: `You owe ${userAName}`, settled: false }
      : { amountMinor, label: `${userAName} owes you`, settled: false };
  }

  throw new Error("Viewer must be a ledger member.");
}

export function describeBalanceWithCounterparty({
  balanceForUserA,
  counterpartyName,
  userAId,
  userBId,
  viewerId,
}: {
  balanceForUserA: bigint;
  counterpartyName: string;
  userAId: string;
  userBId: string;
  viewerId: string;
}): BalanceDescription {
  if (balanceForUserA === 0n) {
    return { amountMinor: 0n, label: "Settled", settled: true };
  }

  const amountMinor = balanceForUserA < 0n ? -balanceForUserA : balanceForUserA;

  if (viewerId === userAId) {
    return balanceForUserA > 0n
      ? { amountMinor, label: `${counterpartyName} owes you`, settled: false }
      : { amountMinor, label: `You owe ${counterpartyName}`, settled: false };
  }

  if (viewerId === userBId) {
    return balanceForUserA > 0n
      ? { amountMinor, label: `You owe ${counterpartyName}`, settled: false }
      : { amountMinor, label: `${counterpartyName} owes you`, settled: false };
  }

  throw new Error("Viewer must be a ledger member.");
}
