---
name: process-lifecycle
description: "Use for tasks involving subprocess, child process, signal, worker process."
---

# Process lifecycle

## Procedure

Trace startup, readiness, cancellation, and exit for the parent and descendants. Reap workers before reporting termination.

## Verification

Test missing executable, early exit, timeout, and a child with descendants.
