---
name: paired-model-evaluation
description: "Use when baseline and candidate models can be scored on the same held-out examples."
---

# Paired model evaluation

## Procedure

### When to use

Use when baseline and candidate models can be scored on the same held-out examples.

### Steps

1. Freeze the held-out set, metric, meaningful improvement, and decision rule. Score both models on identical examples under documented settings and retain stable example IDs, paired outputs, and failures.

2. Join scores by example ID, sort the pairs by ID for reproducibility, and investigate unmatched rows against the fixed failure policy. Estimate the candidate minus baseline metric with paired resampling, keeping dependent examples such as turns from one conversation together.

3. Recompute corpus-level metrics on each resample. Report the estimate, confidence interval, paired sample size, and counts of failures and ties when applicable. Apply the planned rule and report an inconclusive result when the interval still spans the decision boundary.

### Common pitfalls

- Independent resampling discards the relationship between model scores. Use the same resampled units and multiplicities for both systems. [Paired bootstrap for system evaluation](https://aclanthology.org/W04-3250/)

- Dropping examples only when the candidate fails biases the comparison. Count failures according to the predefined rule and report how many pairs were affected.

## Verification

- Compare a model with identical stored outputs and check for zero delta and zero-width paired interval. Then introduce a known change and check its direction and magnitude.

- Shuffle the candidate rows and confirm the same estimate and seeded interval after joining by ID. Run a small noisy fixture and confirm that an interval crossing the planned boundary yields an inconclusive result.
