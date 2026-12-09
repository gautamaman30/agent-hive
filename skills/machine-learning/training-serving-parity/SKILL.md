---
name: training-serving-parity
description: "Use when deployed predictions differ from offline evaluation for equivalent examples."
---

# Training-serving parity

## Procedure

### When to use

Use when deployed predictions differ from offline evaluation for equivalent examples.

### Steps

1. Record feature values and transformations at each boundary for matched synthetic or approved examples.

2. Share transformation definitions or export fitted artifacts with pinned schema, data types, and missing-value handling.

3. Verify feature freshness and join windows along with model version. Alert on meaningful feature or prediction deltas.

### Common pitfalls

- Comparing aggregate predictions hides opposing errors. Compare paired feature vectors and outputs first.

- A small floating-point difference can be harmless while missing features dominate. Use field-specific tolerances and exact categorical checks.

## Verification

- Replay edge cases including missing values and unseen categories through both paths and compare intermediate features.

- Deploy a deliberately mismatched normalization in a fixture and verify the parity check detects it.
