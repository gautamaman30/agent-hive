---
name: timeout-budgets
description: "Use for tasks involving deadline, timeout budget, request timeout."
---

# Timeout budgets

## Procedure

Carry an end-to-end deadline across hops and reserve time for cleanup. Use monotonic time for elapsed intervals.

## Verification

Delay each dependency and verify total elapsed time respects the caller budget.
