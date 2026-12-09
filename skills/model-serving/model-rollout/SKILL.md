---
name: model-rollout
description: "Use when changing a production model could alter user decisions or consume extra serving capacity."
---

# Model rollout

## Procedure

### When to use

Use when changing a production model could alter user decisions or consume extra serving capacity.

### Steps

1. Version preprocessing, model, and postprocessing as a unit. Define rollback thresholds using business and service metrics.

2. Shadow representative traffic against both versioned serving bundles, isolating shadow side effects.

3. Canary a bounded population and define rollback signals with enough samples for the decision.

### Common pitfalls

- Mixing preprocessing versions confounds model comparisons. Attach complete bundle IDs to predictions.

- A global metric can hide a rare severe regression. Compare guarded slices and downstream outcomes.

## Verification

- Shadow identical inputs and compare disagreement, latency, and error distribution.

- Trigger a rollback in staging and confirm later requests use the previous preprocessing, model, and thresholds.
