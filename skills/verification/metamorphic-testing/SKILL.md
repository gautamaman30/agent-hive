---
name: metamorphic-testing
description: "Use when exact answers are costly but predictable input transformations imply testable relations."
---

# Metamorphic testing

## Procedure

### When to use

Use when exact answers are costly but predictable input transformations imply testable relations.

### Steps

1. Define transformations with known output relationships, such as permutation invariance or monotonicity.

2. Define the relation, its domain, and any permissible numerical tolerance.

3. Generate a source example, transform it, and compare the two results using the predicted relationship.

### Common pitfalls

- Permutation invariance fails when order is meaningful. Constrain the transformation to valid cases.

- A constant implementation can satisfy weak relations. Include a relation requiring a known nonzero change.

## Verification

- Verify the relationship across realistic input distributions and boundary cases.

- Apply the transformations to an intentionally flawed implementation and confirm at least one relation exposes it.
