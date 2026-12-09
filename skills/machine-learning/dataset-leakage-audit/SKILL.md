---
name: dataset-leakage-audit
description: "Use when validation quality looks unusually strong or some features may depend on future or label-derived data."
---

# Dataset leakage audit

## Procedure

### When to use

Use when validation quality looks unusually strong or some features may depend on future or label-derived data.

### Steps

1. Write the prediction timestamp and label window. Inventory each feature's event time, availability time, and any train-time transformation.

2. Recompute joins as of each prediction time and fit preprocessing within the training split only. Partition correlated observations by entity or time as required.

3. Rank suspicious features by lineage and compare performance with and without them using the deployment-shaped split.

### Common pitfalls

- An event timestamp alone misses late backfills. Use the timestamp when the serving system could have retrieved the fact.

- Target encodings calculated across folds leak validation labels. Fit inference transformations on training data and generate out-of-fold training values where needed.

## Verification

- Construct a fixture with a feature arriving after inference and confirm the join excludes it.

- Compare random and time-based evaluations, and investigate score changes by feature availability and relevant slice.
