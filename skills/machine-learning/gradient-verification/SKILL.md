---
name: gradient-verification
description: "Use when implementing a custom loss, differentiable operator, or backward pass."
---

# Gradient verification

## Procedure

### When to use

Use when implementing a custom loss, differentiable operator, or backward pass.

### Steps

1. Derive expected parameter shapes and isolate nondifferentiable boundaries before comparing analytic and numerical gradients.

2. Freeze randomness and choose an interior input where the objective is smooth.

3. Perturb one parameter or a search direction symmetrically and compare the numerical slope with the analytic derivative.

### Common pitfalls

- Tiny perturbations amplify roundoff. Sweep step sizes and inspect the stable error region.

- A batch reduction can hide a missing scale factor. Compare single-example and multi-example gradients under the declared reduction.

## Verification

- Use finite differences on small double-precision inputs away from discontinuities.

- Check gradients for a broadcast parameter and an unused input as well as the main weight tensor.
