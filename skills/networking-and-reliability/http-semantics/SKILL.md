---
name: http-semantics
description: "Use when a resource endpoint must work with caches, clients, retries, or conditional updates."
---

# Http semantics

## Procedure

### When to use

Use when a resource endpoint must work with caches, clients, retries, or conditional updates.

### Steps

1. Choose methods, status codes, and cache validators consistent with resource semantics and idempotency.

2. Define resource identity and representations and select methods with the promised safety and idempotency.

3. Compute validators for the served representation and evaluate request preconditions before mutation.

### Common pitfalls

- A validator shared across different representations can validate stale content. Include relevant variation in cache keys.

- Returning a success body for every failure defeats clients' retry logic. Choose statuses consistent with the failure.

## Verification

- Exercise conditional reads, repeated writes, and stale validators.

- Run a conditional GET then a stale conditional write and inspect status, response body, and resource version.
