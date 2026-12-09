---
name: online-migrations
description: "Use when changing stored data while old and new application versions can still write."
---

# Online migrations

## Procedure

### When to use

Use when changing stored data while old and new application versions can still write.

### Steps

1. Use an incremental checkpointed backfill and coordinate overlapping reads and writes during rollout.

2. Add a compatible representation, deploy readers and writers in stages, and track which version owns each value.

3. Backfill in bounded key ranges and condition updates on the source revision before switching reads.

### Common pitfalls

- Unconditional backfill overwrites newer writes. Skip changed rows and reconcile them from the authoritative value.

- Dropping old fields before old writers drain breaks rollback. Observe version usage before removal.

## Verification

- Pause halfway, restart, and verify counts and values while writes continue.

- Change a row during its backfill batch, restart the job, and verify new readers observe the latest value.
