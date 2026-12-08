---
name: rate-limiting
description: "Use for tasks involving rate limit, token bucket, throttling."
---

# Rate limiting

## Procedure

Define identity, refill clock, burst allowance, and response semantics. Make updates atomic under concurrency.

## Verification

Exercise bursts, sustained load, and clock discontinuities.
