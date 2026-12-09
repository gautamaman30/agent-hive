---
name: distributed-leases
description: "Use when a paused former owner could still write after another worker acquires the same resource."
---

# Distributed leases

## Procedure

### When to use

Use when a paused former owner could still write after another worker acquires the same resource.

### Steps

1. Issue monotonic fencing tokens and validate them at the protected resource on every write.

2. Issue a new increasing generation from a consistent authority on each grant.

3. Have the effect owner compare and persist the accepted generation atomically with the protected write.

### Common pitfalls

- Client-side expiry checks miss a pause immediately before dispatch. Validate at the destination.

- Reusing a generation after service restart admits stale writers. Persist generation allocation across failover.

## Verification

- Pause an owner past expiry and confirm its stale write is rejected.

- Resume the old process after a new owner writes and compare the stored value and generation before and after rejection.
