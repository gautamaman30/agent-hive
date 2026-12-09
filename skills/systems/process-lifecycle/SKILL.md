---
name: process-lifecycle
description: "Use when a parent launches other processes and reports readiness, cancellation, or completion."
---

# Process lifecycle

## Procedure

### When to use

Use when a parent launches other processes and reports readiness, cancellation, or completion.

### Steps

1. Trace startup, readiness, cancellation, and exit for the parent and descendants. Reap workers before reporting termination.

2. Track child creation and establish the group or supervision boundary before accepting work.

3. Drain output, send graceful termination, escalate within a deadline, and collect exit statuses.

### Common pitfalls

- Waiting before reading full pipes can deadlock a verbose child. Drain both streams while it runs.

- Terminating only the direct child may leave descendants active. Use the platform's supported process supervision mechanism.

## Verification

- Test missing executable, early exit, timeout, and a child with descendants.

- Launch a child that fills stderr and starts a grandchild, cancel it, and verify bounded exit and cleanup.
