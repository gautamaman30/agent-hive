---
name: replication-lag
description: "Use when a client writes successfully then reads stale data from another node."
---

# Replication lag

## Procedure

### When to use

Use when a client writes successfully then reads stale data from another node.

### Steps

1. Define acceptable staleness and route read-after-write requests with an explicit consistency token or primary read.

2. Return a commit position after mutation and carry it to reads that require session consistency.

3. Wait for the replica to reach that position within a deadline or route to an eligible primary.

### Common pitfalls

- Elapsed wall time cannot prove replication. Compare positions in the correct replication timeline.

- An unconditional primary fallback can overload the leader. Bound waits and expose degraded-read behavior.

## Verification

- Delay a replica after a write and verify the caller's stated consistency guarantee.

- Hold replica apply behind the returned token, read through the normal router, and inspect value and latency.
