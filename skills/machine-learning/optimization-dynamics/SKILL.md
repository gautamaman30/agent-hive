---
name: optimization-dynamics
description: "Use for tasks involving optimizer, learning rate, training divergence."
---

# Optimization dynamics

## Procedure

Log gradient norms, update magnitudes, and a baseline loss. Isolate schedule changes from batch-size and normalization changes.

## Verification

Overfit a small batch and reproduce the loss trajectory with a fixed seed.
