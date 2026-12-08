---
name: cache-consistency
description: "Use for tasks involving cache invalidation, stale cache, cache key."
---

# Cache consistency

## Procedure

Include all result-changing inputs in keys and define invalidation relative to writes and visibility.

## Verification

Race a cache fill with an update and check stale content cannot outlive its contract.
