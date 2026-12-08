---
name: distributed-leases
description: "Use for tasks involving lease, fencing token, distributed lock."
---

# Distributed leases

## Procedure

Issue monotonic fencing tokens and validate them at the protected resource on every write.

## Verification

Pause an owner past expiry and confirm its stale write is rejected.
