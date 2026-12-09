---
name: calibration
description: "Use when predicted probabilities set thresholds, prices, or abstention decisions."
---

# Calibration

## Procedure

### When to use

Use when predicted probabilities set thresholds, prices, or abstention decisions.

### Steps

1. Estimate agreement between predicted confidence and observed frequency using held-out data.

2. Reserve a calibration split disjoint from fitting and final evaluation.

3. Fit a monotone calibrator where appropriate and compare reliability and a proper scoring rule before and after.

### Common pitfalls

- A low average calibration error can hide opposing slice errors. Examine coverage and confidence within each slice.

- Sparse bins look decisive by chance. Report counts and uncertainty or pool adjacent bins.

## Verification

- Report reliability by bucket with sample counts and compare a calibrated baseline.

- Inspect frequency among predictions near the operating threshold and compare with their mean stated probability.
