---
name: amortized-analysis
description: "Use when rare expensive operations accompany many cheap updates to a data structure."
---

# Amortized analysis

## Procedure

### When to use

Use when rare expensive operations accompany many cheap updates to a data structure.

### Steps

1. Bound total work over an operation sequence using credits or a potential function. Separate worst single-operation delay from aggregate cost.

2. Choose a potential based on occupancy or outstanding work. Show its value stays bounded below over legal states.

3. Sum actual cost plus potential change across a sequence, including the initial potential in the bound.

### Common pitfalls

- An average over random inputs misses adversarial sequences. Derive the bound for every allowed sequence.

- Shrinking at the growth threshold can cause repeated copies. Separate resize thresholds and count moved entries.

## Verification

- Measure an alternating growth and shrink workload alongside a monotone workload.

- Record maximum individual copy cost and cumulative copies over repeated threshold crossings.
