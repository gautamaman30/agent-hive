---
name: transaction-isolation
description: "Use when independent transactions can each pass a check and jointly violate a constraint."
---

# Transaction isolation

## Procedure

### When to use

Use when independent transactions can each pass a check and jointly violate a constraint.

### Steps

1. Describe the invariant across rows and select isolation or explicit locking that preserves it.

2. Write a two-session schedule showing both reads, decisions, writes, and commit points.

3. Place the invariant in a constraint, lock a shared guard row, or retry a serializable transaction in full.

### Common pitfalls

- Locking only rows being changed can allow write skew across disjoint rows. Protect the shared predicate.

- Retrying just the final statement reuses stale decisions. Recompute them from a fresh transaction.

## Verification

- Interleave competing transactions to demonstrate the invariant under contention.

- Synchronize two withdrawals or on-call changes after their reads and inspect the final cross-row invariant.
