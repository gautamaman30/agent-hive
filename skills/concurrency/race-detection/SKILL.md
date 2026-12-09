---
name: race-detection
description: "Use when shared state changes unexpectedly depending on thread scheduling or async interleaving."
---

# Race detection

## Procedure

### When to use

Use when shared state changes unexpectedly depending on thread scheduling or async interleaving.

### Steps

1. Map shared reads and writes to synchronization boundaries, including actions separated by an await.

2. Identify the read, decision, and write composing each logical update and assign a synchronization rule.

3. Place barriers immediately after competing reads to reproduce a stale update deterministically.

### Common pitfalls

- An atomic field does not protect a multi-field invariant. Guard the whole transition or publish one immutable replacement.

- Instrumentation may serialize the failing schedule. Use explicit checkpoints and record only the order needed.

## Verification

- Use barriers to force conflicting interleavings instead of relying on sleeps.

- Release two writers that observed the same initial value and verify the final state reflects both logical updates.
