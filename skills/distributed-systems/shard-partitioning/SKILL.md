---
name: shard-partitioning
description: "Use for tasks involving sharding, consistent hashing, partition key."
---

# Shard partitioning

## Procedure

Model key distribution and ownership changes during rebalancing. Preserve routing across membership transitions.

## Verification

Simulate a hot tenant and remove a shard while reads and writes continue.
