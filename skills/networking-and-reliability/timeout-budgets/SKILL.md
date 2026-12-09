---
name: timeout-budgets
description: "Use when nested network calls must finish within a caller-visible latency budget."
---

# Timeout budgets

## Procedure

### When to use

Use when nested network calls must finish within a caller-visible latency budget.

### Steps

1. Carry an end-to-end deadline across hops and reserve time for cleanup. Use monotonic time for elapsed intervals.

2. Derive each hop's allowance from time remaining and include queueing, connection, and body reads.

3. Cancel outstanding work when the deadline expires and bound any essential cleanup.

### Common pitfalls

- Starting a fresh timeout per retry multiplies total latency. Recompute from one monotonic deadline.

- Wall-clock changes distort local elapsed time. Translate incoming deadline metadata into a local monotonic budget.

## Verification

- Delay each dependency and verify total elapsed time respects the caller budget.

- Delay connection and response separately and confirm a second attempt cannot outlive the original deadline.
