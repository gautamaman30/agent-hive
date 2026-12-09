---
name: probabilistic-analysis
description: "Use when expected runtime, error rate, or success probability depends on random choices."
---

# Probabilistic analysis

## Procedure

### When to use

Use when expected runtime, error rate, or success probability depends on random choices.

### Steps

1. Specify the sampling distribution, independence assumptions, confidence target, and randomness source.

2. Define the random variable and distinguish probability over inputs from internal algorithm randomness.

3. Record independent seeds and choose trial counts from the precision needed for the estimate.

### Common pitfalls

- Correlated trials make intervals too narrow. Resample at the independent experimental unit.

- A missing rare event in a short simulation does not imply zero risk. Report an interval or analytic bound.

## Verification

- Run seeded trials and report uncertainty against an analytic or exhaustive baseline.

- Compare empirical frequency to an exactly enumerable toy distribution and report trial count with the interval.
