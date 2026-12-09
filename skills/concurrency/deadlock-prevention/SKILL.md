---
name: deadlock-prevention
description: "Use when threads or transactions can acquire multiple mutually exclusive resources."
---

# Deadlock prevention

## Procedure

### When to use

Use when threads or transactions can acquire multiple mutually exclusive resources.

### Steps

1. Draw the wait-for graph and impose a consistent acquisition order. Avoid holding locks across unpredictable callbacks.

2. Give every lockable resource a stable order and sort dynamic acquisition sets accordingly.

3. Release acquired resources on every failure and move external callbacks outside the critical section.

### Common pitfalls

- Two aliases may refer to one non-reentrant lock. Deduplicate the acquisition set by identity.

- Timeout retries can recreate the same circular wait. Correct the acquisition order at every entry point.

## Verification

- Force opposing acquisition schedules and verify all threads drain.

- Start opposing transfers at a barrier, bound completion time, and reconcile balances after both finish.
