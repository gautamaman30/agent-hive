---
name: shard-partitioning
description: "Use when a dataset or request stream must move across an evolving set of owners."
---

# Shard partitioning

## Procedure

### When to use

Use when a dataset or request stream must move across an evolving set of owners.

### Steps

1. Model key distribution and ownership changes during rebalancing. Preserve routing across membership transitions.

2. Estimate per-key traffic as well as storage and choose partition boundaries from both distributions.

3. Version the routing map and define copy, catch-up, ownership transfer, and old-route handling.

### Common pitfalls

- Hashing distributes keys but cannot split one very hot key. Add a finer partition unit where semantics allow.

- Switching routes before catch-up loses acknowledged writes. Fence the old owner at a known position.

## Verification

- Simulate a hot tenant and remove a shard while reads and writes continue.

- Move a busy range during updates and reconcile acknowledged versions through both current and stale routers.
