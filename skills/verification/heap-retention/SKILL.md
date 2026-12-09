---
name: heap-retention
description: "Use when memory remains live across repeated completed operations."
---

# Heap retention

## Procedure

### When to use

Use when memory remains live across repeated completed operations.

### Steps

1. Drive a fixed workload to a comparable idle point and collect heap snapshots at several iteration counts.

2. Compare retained size and instance counts by constructor, then follow dominator and retaining paths to roots.

3. Break the unwanted lifetime at its owner and keep necessary caches bounded.

### Common pitfalls

- Peak allocation during active work can look like a leak. Compare live sets after cleanup under equivalent GC conditions.

- Snapshot tools may hold inspected values alive. Repeat measurements without retained debugger references.

## Verification

- Repeat the workload after repair and compare live-object growth per iteration.

- Exercise the release path on cancellation as well as success and inspect the original retaining path.
