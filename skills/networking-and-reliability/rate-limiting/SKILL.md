---
name: rate-limiting
description: "Use when a service needs explicit burst and sustained admission limits per identity."
---

# Rate limiting

## Procedure

### When to use

Use when a service needs explicit burst and sustained admission limits per identity.

### Steps

1. Define identity, refill clock, burst allowance, and response semantics. Make updates atomic under concurrency.

2. Define the request cost, bucket capacity, refill rate, and partition key.

3. Apply refill and debit atomically and compute retry delay from the remaining deficit.

### Common pitfalls

- Independent per-worker buckets multiply global capacity. Share state or allocate bounded local quotas.

- Using a caller-controlled key lets one actor consume many buckets. Bind quota to trusted identity.

## Verification

- Exercise bursts, sustained load, and clock discontinuities.

- Run simultaneous requests at a refill boundary and compare accepted cost with the starting balance plus refill.
