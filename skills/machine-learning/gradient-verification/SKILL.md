---
name: gradient-verification
description: "Use for tasks involving gradient, backpropagation, autodiff."
---

# Gradient verification

## Procedure

Derive expected parameter shapes and isolate nondifferentiable boundaries before comparing analytic and numerical gradients.

## Verification

Use finite differences on small double-precision inputs away from discontinuities.
