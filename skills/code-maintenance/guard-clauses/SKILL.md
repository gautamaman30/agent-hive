---
name: guard-clauses
description: "Use when nested conditionals obscure the main path through a function."
---

# Guard clauses

## Procedure

### When to use

Use when nested conditionals obscure the main path through a function.

### Steps

1. Write a decision table for early exits and identify checks with side effects or evaluation dependencies.

2. Move one terminal branch at a time into an early return with the same result and diagnostics.

3. Keep acquisition and cleanup paired across every newly introduced exit.

### Common pitfalls

- Combining predicates can reorder observable calls. Preserve short-circuit order and exception precedence.

- Moving a guard outside a transaction may skip required rollback. Retain its original cleanup scope.

## Verification

- Exercise every row of the decision table, including inputs satisfying two rejecting conditions.

- Record which checks execute and verify expensive or unsafe checks are skipped on earlier rejection.
