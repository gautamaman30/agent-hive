---
name: failure-minimization
description: "Use when a large failing input or command sequence makes a defect difficult to isolate."
---

# Failure minimization

## Procedure

### When to use

Use when a large failing input or command sequence makes a defect difficult to isolate.

### Steps

1. Define a repeatable failure predicate specific to the original symptom and a separate invalid-input outcome.

2. Remove chunks and keep reductions only when the same predicate still fails, then refine granularity.

3. Apply structure-aware simplification to remaining fields and retain the exact environment needed for replay.

### Common pitfalls

- Accepting any error can minimize to a syntax problem. Match the original error or violated invariant.

- State left by the previous trial can fake a reproducer. Reset the fixture before each attempt.

## Verification

- Replay the minimized case from a clean state and compare its failure signature with the original.

- Remove each remaining independent element and record why it is required for the failure.
