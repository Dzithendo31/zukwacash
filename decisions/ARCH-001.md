---
id: ARCH-001
tier: 2
title: Net worth = sum of signed transaction amounts (all-time)
status: active
date: 2026-04-11
author: Dzithendo31
tags: [analytics, finance, semantics]
supersedes: null
superseded_by: null
---

## Decision

Net worth is computed as the **sum of `transaction.amount` across every
non-duplicate, non-transfer transaction for the user**, covering all accounts
and all time. It is NOT bounded to the selected month on the dashboard.

Because amounts are signed (positive = income/credit, negative = expense/debit),
this is mathematically equivalent to:

```
netWorth = Σ income_amount − Σ |expense_amount|
```

which matches the plain-English definition the user specified:
*"the total remaining of all incomes across all accounts minus the expenses
across all"*.

## Context

Users think of net worth as a single question: *"after everything I've earned
and everything I've spent, what's left?"* The calculation must return exactly
that number, with no hidden account-type rules the user can't see in the UI.

The sign convention (`amount > 0` income, `amount < 0` expense) is already
established by the CSV parser (`backend/src/services/csvParser.ts`) and the
Transaction model. The parser reads the signed amount column directly from
bank CSVs, which is the standard South African bank export format.

Duplicate and transfer transactions are excluded so that net worth reflects
economic reality, not bookkeeping artefacts — moving R1000 from a bank to a
savings account should not change net worth.

## Alternatives Considered

### Latest `balanceAfter` per account, with CREDIT_CARD/LOAN subtracted
**Rejected.** This was the previous approach. Problems:
- Relies on `balanceAfter` being correct, which is brittle when CSVs are
  imported in different orders or when a user has gaps in statements.
- Requires hidden per-account-type flipping (credit cards/loans subtracted)
  that users cannot see. When the number looked wrong, they had no way to
  explain *why*.
- Does not match the user's mental model: they articulated net worth as
  `income − expenses`, not as *latest balance per account with special cases*.

### Snapshotting a stored `currentBalance` on the Account model
**Rejected.** Adds state that must be kept in sync on every write, introduces
a source of truth that can drift from the transaction log. The transaction
log is already the authoritative record — derive net worth from it.

### Per-month net worth (only current month's transactions)
**Rejected.** That is "net income this month", which the Dashboard already
shows separately via `totalIncome − totalExpenses`. Net worth is an all-time
measure by definition.

## Tradeoffs Accepted

- **O(N) scan of the transaction collection** on every analytics request. At
  expected data volumes (personal finance, thousands of tx max), this is fine.
  Revisit with aggregation or a materialised `accountBalance` snapshot only
  if the endpoint becomes slow.
- **No account-type special cases**: users with quirky setups (e.g. tracking
  a credit card where the CSV reports outstanding debt as a positive balance
  instead of signed tx deltas) will see a "wrong" number. Solution for those
  users is to fix the CSV sign convention, not to add hidden flipping logic.
- **Duplicates/transfers must be correctly flagged** for the number to be
  right. This is already enforced by the existing `markDuplicates` flow and
  `isTransfer` detection — we are reusing their correctness, not adding new
  invariants.

## Revisit When

- The `/analytics/summary` endpoint latency exceeds 300ms on realistic data.
- A user reports that signed-amount semantics do not match their bank's CSV
  export format for a supported account type.
- We add multi-currency support — summing amounts across currencies is
  meaningless, so the formula will need a currency-aware variant.

## References

- `backend/src/routes/analytics.ts` — `netWorth` calculation
- `backend/src/services/csvParser.ts` — sign convention source
- `backend/src/models/Transaction.ts` — `amount: Number` field
- `frontend/src/pages/Dashboard.tsx` — displays `analytics.netWorth`
- `frontend/src/pages/Analytics.tsx` — displays `analytics.netWorth`
