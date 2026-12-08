---
name: mixed-precision
description: "Use for tasks involving mixed precision, bfloat16, loss scaling."
---

# Mixed precision

## Procedure

Separate storage, compute, and accumulation precision. Detect underflow and overflow during reductions and backward passes.

## Verification

Compare small runs with an FP32 reference and inspect gradients for nonfinite values.
