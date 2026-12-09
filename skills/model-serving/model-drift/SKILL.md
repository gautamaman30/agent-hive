---
name: model-drift
description: "Use when a deployed model's population or error distribution changes over time."
---

# Model drift

## Procedure

### When to use

Use when a deployed model's population or error distribution changes over time.

### Steps

1. Track changes in inputs, predictions, and delayed labels separately; choose slices with sufficient sample support.

2. Define a stable reference window and separate feature, prediction, and observed outcome signals.

3. Set per-slice thresholds using baseline variation and account for delayed or incomplete labels.

### Common pitfalls

- A pipeline schema change can resemble population drift. Check input validity and lineage first.

- A tiny segment can dominate alerts through noise. Require minimum support and record uncertainty.

## Verification

- Replay a known shift and measure detection delay and false alarm rate.

- Replay a seasonal but expected change beside a known damaging shift and compare alert timing and precision.
