const rupeeFormatter = new Intl.NumberFormat("en-IN", {
  currency: "INR",
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
  style: "currency",
});

export function formatMoney(amountMinor: bigint | number, currency = "INR") {
  const minor =
    typeof amountMinor === "bigint" ? Number(amountMinor) : amountMinor;
  const major = minor / 100;

  if (currency !== "INR") {
    return `${currency} ${major.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
  }

  return rupeeFormatter.format(major);
}

export function parseMajorToMinor(input: string): bigint {
  const trimmed = input.trim().replace(/,/g, "");

  if (!/^\d+(\.\d{0,2})?$/.test(trimmed)) {
    throw new Error("Enter a valid rupee amount with at most 2 decimals.");
  }

  const [rupees, paise = ""] = trimmed.split(".");
  const normalizedPaise = paise.padEnd(2, "0").slice(0, 2);
  const minor = BigInt(rupees) * 100n + BigInt(normalizedPaise || "0");

  if (minor <= 0n) {
    throw new Error("Amount must be greater than zero.");
  }

  return minor;
}
