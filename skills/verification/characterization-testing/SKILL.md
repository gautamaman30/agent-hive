---
name: characterization-testing
description: "Use before altering poorly documented code whose existing clients depend on subtle behavior."
---

# Characterization testing

## Procedure

### When to use

Use before altering poorly documented code whose existing clients depend on subtle behavior.

### Steps

1. Observe the public entry point on representative production-shaped fixtures including historical edge cases.

2. Capture stable outputs, effects, and error behavior and mark surprising behavior for separate product decisions.

3. Introduce the refactor behind these observations and review intentional behavior changes separately.

### Common pitfalls

- Capturing timestamps or random IDs creates noise. Control nondeterminism without masking meaningful differences.

- A golden output can freeze a known defect. Label the disputed behavior and decide explicitly before changing it.

## Verification

- Run the characterization suite on both the original and refactored implementation.

- Perturb one returned value or effect in a disposable build and confirm a relevant example fails.
