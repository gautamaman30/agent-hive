---
name: model-checkpoints
description: "Use for tasks involving model checkpoint, training resume, optimizer state."
---

# Model checkpoints

## Procedure

Persist parameters, optimizer, scheduler, random state, and data position together with compatibility metadata.

## Verification

Interrupt training and compare the next update to an uninterrupted run.
