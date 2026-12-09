---
name: class-imbalance
description: "Use when a rare label carries substantial cost and aggregate accuracy conceals missed detections."
---

# Class imbalance

## Procedure

### When to use

Use when a rare label carries substantial cost and aggregate accuracy conceals missed detections.

### Steps

1. Track prevalence and the cost of each error. Choose sampling, weighting, and thresholds on separate validation data.

2. Estimate deployment prevalence and choose a decision metric reflecting false positives and misses.

3. Train with the chosen weighting or resampling, then select the operating threshold on representative validation data.

### Common pitfalls

- Oversampling before splitting leaks duplicates. Resample training partitions only.

- Precision measured on an artificially balanced test set can mislead. Reweight or evaluate at natural prevalence.

## Verification

- Report per-class recall and precision at the deployment prevalence.

- Report the confusion counts and expected workload at the selected threshold, including uncertainty for rare positives.
