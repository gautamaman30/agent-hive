---
name: pairwise-testing
description: "Use when exhaustive combinations of supported options exceed the test budget."
---

# Pairwise testing

## Procedure

### When to use

Use when exhaustive combinations of supported options exceed the test budget.

### Steps

1. List factors, values, and constraints that make some combinations impossible.

2. Construct a suite covering each feasible pair and add targeted higher-order cases for known interactions.

3. Map each row to a runnable configuration and an outcome oracle.

### Common pitfalls

- Discarding invalid rows after generation can remove the only coverage of a pair. Recompute coverage under constraints.

- Pair coverage misses three-way faults. Include known interacting triples explicitly.

## Verification

- Enumerate feasible pairs independently and confirm every pair occurs in at least one executed case.

- Inject a fault requiring a chosen pair and verify the matrix exercises it with an observable failure.
