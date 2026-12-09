---
name: fault-injection
description: "Use when a crash, timeout, or lost response could leave an operation partially applied."
---

# Fault injection

## Procedure

### When to use

Use when a crash, timeout, or lost response could leave an operation partially applied.

### Steps

1. Enumerate external effects and inject a failure on each side of its persistence boundary.

2. Name durable facts and observable effects immediately before and after each transition.

3. Inject deterministic stops at those boundaries and restart with only the state a real worker could recover.

### Common pitfalls

- Throwing an exception runs cleanup that a process kill skips. Include abrupt termination where durability matters.

- A mock that rolls back remote effects on restart hides duplicates. Keep the effect ledger outside the failed process.

## Verification

- Restart and verify both observable results and durable state.

- Compare effect identities as well as counts after replay and confirm incomplete work reaches a defined outcome.
