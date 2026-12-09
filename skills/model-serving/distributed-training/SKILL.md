---
name: distributed-training
description: "Use when splitting a training update across devices changes effective gradients or sample coverage."
---

# Distributed training

## Procedure

### When to use

Use when splitting a training update across devices changes effective gradients or sample coverage.

### Steps

1. Specify global batch, gradient normalization, synchronization points, and per-rank randomness.

2. Define the global sample count per update, including accumulation and uneven rank batches.

3. Synchronize parameter initialization and normalize local loss by the intended global reduction.

### Common pitfalls

- A mean of local means overweights smaller batches. Reduce weighted sums and counts for uneven shards.

- Repeated sampler seeds can duplicate examples across ranks. Inspect consumed sample IDs by rank and epoch.

## Verification

- Compare one update on a single device against the same effective batch across ranks.

- Compare optimizer state and parameter deltas after one synchronized update with the single-device reference.
