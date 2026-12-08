---
name: idempotent-operations
description: "Use for tasks involving idempotent, deduplication, replay."
---

# Idempotent operations

## Procedure

Bind a stable operation key to its intended inputs and persist the outcome atomically with the effect.

## Verification

Replay identical requests concurrently and reject a reused key with different inputs.
