---
name: incremental-pipelines
description: "Use when a recurring transformation consumes only source changes since its previous run."
---

# Incremental pipelines

## Procedure

### When to use

Use when a recurring transformation consumes only source changes since its previous run.

### Steps

1. Bind checkpoints to a consistent source position and make output writes replayable.

2. Record an ordered source offset alongside the source identity and schema version.

3. Apply inserts, updates, and tombstones with stable record keys before publishing a durable progress marker.

### Common pitfalls

- A timestamp cursor can skip ties. Add a sequence position or replay an overlapping interval with deduplication.

- Advancing progress before sink commit loses rows. Tie progress to the commit or make the whole batch replayable.

## Verification

- Replay a checkpoint boundary and verify deletes, updates, and duplicates reconcile.

- Interrupt between sink commit and offset update and compare final output against a full recomputation.
