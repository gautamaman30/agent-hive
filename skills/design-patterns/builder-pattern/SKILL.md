---
name: builder-pattern
description: "Use when constructing one object needs many optional inputs and cross-field constraints."
---

# Builder pattern

## Procedure

### When to use

Use when constructing one object needs many optional inputs and cross-field constraints.

### Steps

1. Separate required fields from optional choices and establish sensible defaults at the builder boundary.

2. Collect named choices and validate combinations in the final build operation.

3. Copy or freeze accumulated values so the result's lifetime is independent of builder reuse.

### Common pitfalls

- Validation in a setter can reject valid intermediate orderings. Check final cross-field constraints when building.

- Sharing a mutable list leaks later builder edits into prior products. Snapshot it at build time.

## Verification

- Build the same result with fields specified in different valid orders.

- Build twice, mutate the builder, and confirm prior products and reported validation errors are independent.
