---
name: input-validation
description: "Use when external data controls allocation, indexing, or a persistent state change."
---

# Input validation

## Procedure

### When to use

Use when external data controls allocation, indexing, or a persistent state change.

### Steps

1. Validate structure, size, and semantic bounds before allocating resources or performing effects.

2. Validate transport size, structure, field types, and cross-field constraints at the entry boundary.

3. Convert once to a validated representation and carry that type into downstream operations.

### Common pitfalls

- Coercion can accept an empty string as zero. Specify accepted representations and reject ambiguous conversions.

- Checking size after decoding can already exhaust resources. Bound expansion and nesting while reading.

## Verification

- Exercise malformed, oversized, and boundary-valid inputs.

- Send the largest allowed input and its smallest invalid neighbor and inspect resource usage and mutation count.
