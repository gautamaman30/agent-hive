---
name: saga-recovery
description: "Use when a business transaction spans services without a shared atomic commit."
---

# Saga recovery

## Procedure

### When to use

Use when a business transaction spans services without a shared atomic commit.

### Steps

1. Record durable step outcomes and make compensation safe to repeat. Describe irreversible steps explicitly.

2. List durable milestones, compensation arguments, and the point where reversal needs human action.

3. Record each forward or compensation attempt and resume from its last known outcome.

### Common pitfalls

- A refund is a new business operation and can fail. Give it its own identity and retry state.

- Restoring an old snapshot can erase unrelated changes. Compensate only the specific reservation or debit.

## Verification

- Interrupt each step and compensation and verify convergence to a known state.

- Fail the second reservation after the first succeeds and interrupt its compensation. Confirm one release and a terminal outcome.
