---
name: structured-cancellation
description: "Use when a parent operation launches child work that may still be running at timeout or shutdown."
---

# Structured cancellation

## Procedure

### When to use

Use when a parent operation launches child work that may still be running at timeout or shutdown.

### Steps

1. Give each operation a cancellation owner, propagate the reason through descendants, and join all cleanup before returning.

2. Register child tasks and cleanup handlers with the parent before exposing the operation as started.

3. Propagate cancellation into blocking calls and await child termination before releasing shared state.

### Common pitfalls

- Fire-and-forget work escapes its owner's lifetime. Return a joinable handle or use a task group.

- A canceled context can suppress cleanup calls. Give essential teardown its own bounded deadline.

## Verification

- Cancel during setup, blocked work, and teardown; verify no late side effects.

- After the parent returns, count live children and listener registrations and confirm both reach baseline.
