---
name: race-detection
description: "Use for tasks involving race condition, shared mutable, interleaving."
---

# Race detection

## Procedure

Map shared reads and writes to synchronization boundaries, including actions separated by an await.

## Verification

Use barriers to force conflicting interleavings instead of relying on sleeps.
