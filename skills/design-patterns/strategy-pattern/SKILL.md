---
name: strategy-pattern
description: "Use when callers need to select among algorithms sharing one result contract."
---

# Strategy pattern

## Procedure

### When to use

Use when callers need to select among algorithms sharing one result contract.

### Steps

1. Define the input, output, error behavior, and invariants common to all algorithms.

2. Extract each algorithm into a function or object and select it once at the configuration boundary.

3. Keep per-invocation state local and supply strategy-specific data through explicit configuration.

### Common pitfalls

- A strategy switch inside every caller duplicates selection. Pass the chosen strategy into the caller.

- A generic options bag weakens the common contract. Validate algorithm-specific options when constructing it.

## Verification

- Run one contract suite for every strategy, including empty or boundary input.

- Swap algorithms for the same caller and confirm only the documented result policy changes.
