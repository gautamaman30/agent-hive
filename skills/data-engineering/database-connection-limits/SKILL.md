---
name: database-connection-limits
description: "Use when application scaling can exceed a database's safe connection or concurrency envelope."
---

# Database connection limits

## Procedure

### When to use

Use when application scaling can exceed a database's safe connection or concurrency envelope.

### Steps

1. Reserve capacity for administration, replication, and background work, then calculate limits across maximum application replicas.

2. Set pool sizes, acquisition timeouts, and bounded queues by workload. Compare active, idle, and waiting counts against throughput.

3. Track connection owners and transaction duration. Isolate bulk work if it starves latency-sensitive queries.

### Common pitfalls

- A larger pool can increase database contention. Establish the useful concurrency limit with load measurements.

- A rollout can temporarily run two versions at once. Include overlap and retry traffic in the capacity calculation.

## Verification

- Scale replicas and run representative parallel traffic while observing connections, wait time, and latency.

- Exhaust the configured budget and verify bounded failures, recovery, and reserved administrative access.
