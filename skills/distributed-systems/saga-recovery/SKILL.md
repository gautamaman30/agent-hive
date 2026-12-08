---
name: saga-recovery
description: "Use for tasks involving saga, compensating transaction, workflow rollback."
---

# Saga recovery

## Procedure

Record durable step outcomes and make compensation safe to repeat. Describe irreversible steps explicitly.

## Verification

Interrupt each step and compensation and verify convergence to a known state.
