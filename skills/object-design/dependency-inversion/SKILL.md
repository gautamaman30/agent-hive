---
name: dependency-inversion
description: "Use when a high-level policy imports infrastructure details that change or complicate testing."
---

# Dependency inversion

## Procedure

### When to use

Use when a high-level policy imports infrastructure details that change or complicate testing.

### Steps

1. Identify the operations the policy actually requires, including failure and consistency guarantees.

2. Define that contract at the policy boundary and implement it in the infrastructure layer.

3. Wire the concrete adapter at application startup and pass it into the policy explicitly.

### Common pitfalls

- Putting an interface next to a vendor SDK can leak vendor data types. Translate them inside the adapter.

- A global service locator hides required dependencies. Make the dependency visible at construction or invocation.

## Verification

- Run the policy with an in-memory implementation and no infrastructure setup.

- Use the same boundary contract on the production adapter and inspect import direction for cycles.
