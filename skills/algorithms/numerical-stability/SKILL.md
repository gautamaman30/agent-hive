---
name: numerical-stability
description: "Use when a calculation loses significant digits through subtraction, rounding, or accumulation at mixed scales."
---

# Numerical stability

## Procedure

### When to use

Use when a calculation loses significant digits through subtraction, rounding, or accumulation at mixed scales.

### Steps

1. Estimate error propagation and choose a stable formulation or accumulation scheme for the expected scale.

2. Identify the operation amplifying error. Estimate the expected magnitude of the result relative to its operands.

3. Reformulate sensitive expressions or use compensated summation. Set separate absolute and relative error bounds for comparison.

### Common pitfalls

- A purely relative tolerance explodes near zero. Choose an absolute floor from the problem's units.

- A convenient decimal example may round exactly. Include representable neighbors and inputs of opposite scales.

## Verification

- Compare against a higher-precision reference for large, tiny, and nearly equal operands.

- Sweep perturbations around the cancellation point and report maximum absolute error near zero and relative error away from zero.
