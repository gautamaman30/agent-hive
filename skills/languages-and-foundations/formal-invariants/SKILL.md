---
name: formal-invariants
description: "Use when a concurrent protocol or workflow has too many interleavings to check by examples alone."
---

# Formal invariants

## Procedure

### When to use

Use when a concurrent protocol or workflow has too many interleavings to check by examples alone.

### Steps

1. State a safety property and a progress condition. Enumerate small reachable states under nondeterministic choices.

2. Model only state relevant to the property and include failure or pause transitions.

3. Search from valid initial states and retain a shortest violating trace for explanation.

### Common pitfalls

- An overly restrictive model can prove a property vacuously. Check that contested states are reachable.

- Progress claims may require fairness. State scheduler assumptions before interpreting an infinite waiting trace.

## Verification

- Look for a minimal counterexample and check that the repaired model excludes it.

- Deliberately remove one guard to produce a counterexample, restore it, and recheck the same bounded model.
