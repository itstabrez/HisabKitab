import { describe, expect, it } from "vitest";

import {
  deriveBalanceForUserA,
  describeBalanceForViewer,
  describeBalanceWithCounterparty,
  LedgerEntry,
} from "@/lib/ledger/math";
import { parseMajorToMinor, formatMoney } from "@/lib/format/currency";

const userA = "a";
const userB = "b";

function entry(
  fromUserId: string,
  toUserId: string,
  amountMinor: bigint,
  status: LedgerEntry["status"] = "CONFIRMED",
): LedgerEntry {
  return { amountMinor, fromUserId, status, toUserId };
}

describe("ledger math", () => {
  it("matches the required 40000 -> 5000 return -> 10000 example", () => {
    const entries = [
      entry(userA, userB, 4_000_000n),
      entry(userB, userA, 500_000n),
      entry(userA, userB, 1_000_000n),
    ];

    expect(deriveBalanceForUserA(entries, userA, userB)).toBe(4_500_000n);
  });

  it("crosses through zero and flips direction without blocking overpayment", () => {
    const balance = deriveBalanceForUserA(
      [entry(userA, userB, 1_000_000n), entry(userB, userA, 1_500_000n)],
      userA,
      userB,
    );

    expect(balance).toBe(-500_000n);
    expect(
      describeBalanceForViewer({
        balanceForUserA: balance,
        userAId: userA,
        userAName: "Asha",
        userBId: userB,
        userBName: "Bilal",
        viewerId: userA,
      }),
    ).toMatchObject({ amountMinor: 500_000n, label: "You owe Bilal" });
  });

  it("ignores pending, rejected, and cancelled entries", () => {
    const balance = deriveBalanceForUserA(
      [
        entry(userA, userB, 1_000_000n, "PENDING"),
        entry(userA, userB, 1_000_000n, "REJECTED"),
        entry(userA, userB, 1_000_000n, "CANCELLED"),
      ],
      userA,
      userB,
    );

    expect(balance).toBe(0n);
  });

  it("allows a confirmed reversal to neutralize the target exactly", () => {
    const balance = deriveBalanceForUserA(
      [entry(userA, userB, 4_000_000n), entry(userB, userA, 4_000_000n)],
      userA,
      userB,
    );

    expect(balance).toBe(0n);
  });

  it("parses paise without floating point drift", () => {
    expect(parseMajorToMinor("40000")).toBe(4_000_000n);
    expect(parseMajorToMinor("0.01")).toBe(1n);
    expect(parseMajorToMinor("45,000.50")).toBe(4_500_050n);
    expect(() => parseMajorToMinor("1.999")).toThrow();
    expect(formatMoney(4_500_000n)).toContain("45,000");
  });

  it("uses the counterparty name instead of saying you owe you", () => {
    expect(
      describeBalanceWithCounterparty({
        balanceForUserA: 4_500_000n,
        counterpartyName: "Asha",
        userAId: userA,
        userBId: userB,
        viewerId: userB,
      }),
    ).toMatchObject({ label: "You owe Asha" });
  });
});
