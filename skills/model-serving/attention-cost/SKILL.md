---
name: attention-cost
description: "Use when sequence length, masking, or padding dominates transformer memory or latency."
---

# Attention cost

## Procedure

### When to use

Use when sequence length, masking, or padding dominates transformer memory or latency.

### Steps

1. Model memory and compute separately for prefill and decode. Validate mask and padding conventions across batching.

2. Separate quadratic prompt attention from per-token decoding against the growing cache.

3. Measure batch token shapes and inspect whether the chosen kernel materializes the score matrix.

### Common pitfalls

- Counting parameters alone misses activation peaks. Record peak bytes while sweeping prompt length.

- Padding masks with the wrong polarity allow invalid attention. Compare each real position to an unpadded reference.

## Verification

- Compare padded and unpadded outputs and sweep sequence length against peak memory.

- Double prompt length under a fixed batch and record prefill time, decode time, and maximum memory separately.
