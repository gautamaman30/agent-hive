---
name: distributed-training
description: "Use for tasks involving distributed training, all reduce, data parallel."
---

# Distributed training

## Procedure

Specify global batch, gradient normalization, synchronization points, and per-rank randomness.

## Verification

Compare one update on a single device against the same effective batch across ranks.
