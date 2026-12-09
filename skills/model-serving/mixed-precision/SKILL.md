---
name: mixed-precision
description: "Use when faster low-precision arithmetic changes training or inference stability."
---

# Mixed precision

## Procedure

### When to use

Use when faster low-precision arithmetic changes training or inference stability.

### Steps

1. Separate storage, compute, and accumulation precision. Detect underflow and overflow during reductions and backward passes.

2. Identify sensitive reductions and master state that require wider accumulation.

3. Monitor activation ranges and use loss scaling where gradient underflow requires it.

### Common pitfalls

- Clipping scaled gradients applies the wrong threshold. Unscale before clipping or norm inspection.

- A skipped optimizer update can desynchronize a scheduler. Advance step-dependent state only on a real update.

## Verification

- Compare small runs with an FP32 reference and inspect gradients for nonfinite values.

- Force an overflow in a small training run and verify safe skip, finite parameters, and subsequent recovery.
