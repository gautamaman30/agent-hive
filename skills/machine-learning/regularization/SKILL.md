---
name: regularization
description: "Use when training performance improves while validation performance degrades."
---

# Regularization

## Procedure

### When to use

Use when training performance improves while validation performance degrades.

### Steps

1. Measure the train-validation gap and choose a regularizer matched to model capacity and sample size.

2. Check leakage and label quality before attributing the gap to model capacity.

3. Tune weight decay, augmentation, dropout, or stopping time against a fixed validation split.

### Common pitfalls

- Leaving dropout active at evaluation adds noise. Confirm evaluation mode for the validation pass.

- Increasing augmentation can change the label. Inspect transformed examples for preserved task semantics.

## Verification

- Compare validation behavior over several seeds using the same training budget.

- Plot train and validation curves and compare the selected checkpoint across seeds with a capacity-matched baseline.
