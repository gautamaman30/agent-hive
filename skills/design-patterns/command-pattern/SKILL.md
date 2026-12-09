---
name: command-pattern
description: "Use when a user action must be represented independently for queuing, undo, or replay."
---

# Command pattern

## Procedure

### When to use

Use when a user action must be represented independently for queuing, undo, or replay.

### Steps

1. Capture the receiver, intended parameters, and minimum prior state needed to reverse the operation.

2. Implement execute and undo against stable entity identities and define eligibility for reversal.

3. Push history only after successful execution and invalidate redo history after a divergent edit.

### Common pitfalls

- Capturing mutable references changes recorded intent. Snapshot the required parameters at creation.

- Undoing via an old full snapshot can erase later changes. Store a scoped inverse and check its preconditions.

## Verification

- Execute two commands, undo both, and compare observable state with the initial fixture.

- Undo one command, perform a different edit, and confirm stale redo is unavailable.
