# Product Rules

- Hisab Kitab records obligations and repayments only. It does not move money.
- A pair of users has at most one active personal ledger in v1.
- Amounts are stored as integer paise, never floating point.
- Only confirmed entries affect the official balance.
- Pending entries require counterparty confirmation.
- Creators can cancel pending entries.
- Counterparties can confirm or reject pending entries.
- Creators cannot confirm their own entries.
- Confirmed entries are not destructively edited or deleted by clients.
- Corrections use reversal entries that preserve history.
- Permanent deletion is allowed only through a two-person flow: one ledger member requests deletion and the other member approves it.
- UI wording is always viewer-oriented: "You owe X", "X owes you", or "Settled".
