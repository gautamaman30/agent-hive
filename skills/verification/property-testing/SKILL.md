---
name: property-testing
description: "Use when a broad input space has an invariant stronger than a handful of examples."
---

# Property testing

## Procedure

### When to use

Use when a broad input space has an invariant stronger than a handful of examples.

### Steps

1. Identify an invariant or round-trip property independent of the implementation. Generate legal and boundary-heavy inputs.

2. Build a generator around valid structure, deliberate edge cases, and realistic distributions.

3. Persist failing seeds and shrink the input while preserving its validity and failure.

### Common pitfalls

- A property mirroring implementation logic repeats the same bug. Derive it from the external contract.

- Filtering most generated values wastes exploration. Construct constrained values directly.

## Verification

- Confirm counterexamples shrink to a useful minimal case.

- Introduce a known boundary error and check that the generator finds it and the shrunk case reproduces unaided.
