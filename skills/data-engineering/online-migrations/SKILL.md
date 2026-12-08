---
name: online-migrations
description: "Use for tasks involving database migration, backfill, online migration."
---

# Online migrations

## Procedure

Use an incremental checkpointed backfill and coordinate overlapping reads and writes during rollout.

## Verification

Pause halfway, restart, and verify counts and values while writes continue.
