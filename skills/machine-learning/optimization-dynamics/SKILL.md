---
name: optimization-dynamics
description: "Use when training diverges, stalls, or changes unexpectedly after optimizer tuning."
---

# Optimization dynamics

## Procedure

### When to use

Use when training diverges, stalls, or changes unexpectedly after optimizer tuning.

### Steps

1. Log gradient norms, update magnitudes, and a baseline loss. Isolate schedule changes from batch-size and normalization changes.

2. Log per-layer parameter norms, gradient norms, update ratios, learning rate, and batch statistics.

3. Vary one schedule parameter at a time and compare runs by both optimizer steps and examples seen.

### Common pitfalls

- Gradient accumulation changes the effective update scale. Normalize for the declared effective batch.

- Averaged loss can mask one unstable layer. Inspect the first nonfinite activation, gradient, or optimizer state.

## Verification

- Overfit a small batch and reproduce the loss trajectory with a fixed seed.

- Plot loss and update ratio through warm-up and compare with a fixed-rate run on the same batch sequence.
