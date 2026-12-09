---
name: decision-threshold-selection
description: "Use when model outputs drive a binary action, review queue, or abstention policy."
---

# Decision threshold selection

## Procedure

### When to use

Use when model outputs drive a binary action, review queue, or abstention policy.

### Steps

1. Translate false positives, false negatives, and review capacity into decision constraints.

2. Sweep thresholds on held-out, deployment-shaped data. Report tradeoffs and uncertainty for meaningful slices.

3. Choose and version one threshold policy, then evaluate it on an untouched set and schedule monitoring for prevalence shifts.

### Common pitfalls

- Optimizing the threshold on the final test set invalidates its estimate. Separate threshold selection from reporting.

- A threshold tuned under one base rate can overload review after traffic changes. Model review volume across plausible demand.

## Verification

- Verify the chosen point meets accuracy and queue-volume bounds on held-out data.

- Simulate prevalence change and verify monitoring detects when the configured operating point needs review.
