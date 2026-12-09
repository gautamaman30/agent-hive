---
name: idempotent-operations
description: "Use when duplicate deliveries or an unknown tool outcome could repeat a charge, ticket, or other effect."
---

# Idempotent operations

## Procedure

### When to use

Use when duplicate deliveries or an unknown tool outcome could repeat a charge, ticket, or other effect.

### Steps

1. Bind a stable operation key to its intended inputs and persist the outcome atomically with the effect.

2. Scope the key to tenant and logical action. Store canonical inputs and the destination receipt under a uniqueness constraint.

3. For a remote effect, pass that key to a destination that atomically records the key with its mutation. Reconcile uncertain outcomes after its retention window.

### Common pitfalls

- A fresh key per attempt defeats replay protection. Persist the original key before the first dispatch.

- Two equal payloads can represent separate intentions. Give separate actions distinct keys and compare inputs on key reuse.

## Verification

- Replay identical requests concurrently and reject a reused key with different inputs.

- Kill the worker after ticket creation but before its receipt is checkpointed. Resume the original run and deliver the event twice concurrently. Inspect one ticket, matching receipts, and no mutation on a changed target. [AWS on idempotent APIs](https://aws.amazon.com/builders-library/making-retries-safe-with-idempotent-APIs/)
