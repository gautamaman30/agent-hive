---
name: cache-consistency
description: "Use when reads through a cache must satisfy a declared freshness or isolation guarantee."
---

# Cache consistency

## Procedure

### When to use

Use when reads through a cache must satisfy a declared freshness or isolation guarantee.

### Steps

1. Include all result-changing inputs in keys and define invalidation relative to writes and visibility.

2. Map write commit, invalidation, fill, and expiry for each key variant.

3. Use revisions or guarded fills when an older read can populate the cache after invalidation.

### Common pitfalls

- Keying only by object ID can mix tenants or locales. Include visibility and representation dimensions.

- A TTL limits age only from insertion. Account for a stale origin read that finishes after the update.

## Verification

- Race a cache fill with an update and check stale content cannot outlive its contract.

- Pause a fill, commit and invalidate a newer value, then resume the fill and measure what later readers receive.
