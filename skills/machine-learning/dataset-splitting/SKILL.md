---
name: dataset-splitting
description: "Use when related observations or future information could leak across model evaluation partitions."
---

# Dataset splitting

## Procedure

### When to use

Use when related observations or future information could leak across model evaluation partitions.

### Steps

1. Split by the unit of independence and by time where deployment predicts future events. Fit preprocessing on training data only.

2. Identify shared users, devices, time windows, and duplicate examples that invalidate row-wise independence.

3. Group or split chronologically before fitting transforms and persist membership for reproducible comparisons.

### Common pitfalls

- Fitting a vocabulary or scaler on all rows leaks holdout information. Fit each transform inside its training fold.

- A random split of near duplicates inflates scores. Cluster related records before assigning folds.

## Verification

- Check overlap in identifiers, near duplicates, and features derived after prediction time.

- Inspect the closest train-test pairs and verify a newly introduced holdout-only category follows the unknown-value path.
