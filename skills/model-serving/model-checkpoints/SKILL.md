---
name: model-checkpoints
description: "Use when interrupted training must continue with the same optimizer trajectory and data position."
---

# Model checkpoints

## Procedure

### When to use

Use when interrupted training must continue with the same optimizer trajectory and data position.

### Steps

1. Persist parameters, optimizer, scheduler, random state, and data position together with compatibility metadata.

2. Version the bundle and record tensor names, shapes, shard layout, global update count, and sampler cursor.

3. Publish only after every shard and manifest is durable. Restore all state before drawing the next batch.

### Common pitfalls

- Restoring just weights loses momentum and adaptive moments. Restore optimizer slots and learning-rate schedule together.

- Reseeding from the original seed restarts the random stream. Save generator states for each worker and device.

## Verification

- Interrupt training and compare the next update to an uninterrupted run.

- Match next batch IDs, learning rate, loss, and parameter delta against uninterrupted training within the declared numerical tolerance.
