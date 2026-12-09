---
name: infrastructure-drift
description: "Use when declarative infrastructure configuration diverges from deployed resources or recorded state."
---

# Infrastructure drift

## Procedure

### When to use

Use when declarative infrastructure configuration diverges from deployed resources or recorded state.

### Steps

1. Identify the workspace, remote state lineage, provider account, and deployed environment before planning.

2. Compare refresh results with desired configuration and determine whether each change was intentional, provider-managed, or accidental.

3. Review a fresh plan for destructive replacement and choose to adopt intentional changes or revert drift through the normal deployment path.

### Common pitfalls

- Applying an old plan can act on obsolete state. Regenerate after external changes or state recovery.

- Ignoring a broad property group can hide meaningful drift. Scope exceptions to observed provider-managed fields.

## Verification

- Seed a change in a disposable environment and confirm the plan identifies the expected resource and field.

- Reconcile the change, then rerun planning to confirm convergence and check that a representative service remains healthy.
