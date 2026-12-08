---
name: replication-lag
description: "Use for tasks involving replica lag, read replica, eventual consistency."
---

# Replication lag

## Procedure

Define acceptable staleness and route read-after-write requests with an explicit consistency token or primary read.

## Verification

Delay a replica after a write and verify the caller's stated consistency guarantee.
