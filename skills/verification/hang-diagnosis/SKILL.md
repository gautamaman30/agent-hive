---
name: hang-diagnosis
description: "Use when a process remains alive without completing an operation or consuming expected work."
---

# Hang diagnosis

## Procedure

### When to use

Use when a process remains alive without completing an operation or consuming expected work.

### Steps

1. Capture multiple stack or task snapshots with timestamps and identify which stacks make progress.

2. Connect each blocked task to the lock owner, event producer, pipe, or dependency it awaits.

3. Reproduce the missing wakeup, full pipe, or circular wait using controlled scheduling.

### Common pitfalls

- One idle stack can be normal. Correlate it with outstanding work and repeated unchanged snapshots.

- Killing the process first destroys ownership evidence. Collect bounded diagnostics before termination.

## Verification

- Force the original wait and verify the responsible event now wakes the intended task.

- Inspect outstanding tasks after completion and repeat shutdown while the wait is active.
