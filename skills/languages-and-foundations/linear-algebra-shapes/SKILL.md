---
name: linear-algebra-shapes
description: "Use when implementing a numerical routine with matrix products, batched operations, or implicit broadcasting."
---

# Linear algebra shapes

## Procedure

### When to use

Use when implementing a numerical routine with matrix products, batched operations, or implicit broadcasting.

### Steps

1. Assign a meaning and dimension name to every axis, including batch, sample, and coordinate axes. Write expected shapes at operation boundaries.

2. Check contracted axes for matrix products and broadcast axes for elementwise operations. Insert explicit reshape or transpose only where the semantics require it.

3. Track units and data type alongside shape. Use non-square sizes when documenting and testing dimensions.

### Common pitfalls

- Matching dimensions can conceal a swapped axis when sizes coincide. Choose unequal fixture sizes across unrelated axes.

- Implicit broadcasting can turn a vector result into a full matrix. Assert the result shape before reducing or allocating downstream.

## Verification

- Compare the vectorized result with a small loop reference on distinct axis sizes and nonconstant values.

- Test a batch size of one and incompatible input sizes, and verify the error points to the relevant axes.
