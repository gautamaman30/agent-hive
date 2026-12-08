---
name: dataset-splitting
description: "Use for tasks involving train test split, data leakage, holdout."
---

# Dataset splitting

## Procedure

Split by the unit of independence and by time where deployment predicts future events. Fit preprocessing on training data only.

## Verification

Check overlap in identifiers, near duplicates, and features derived after prediction time.
