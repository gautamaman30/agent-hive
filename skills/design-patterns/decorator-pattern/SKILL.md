---
name: decorator-pattern
description: "Use when independent behaviors such as timing and caching must wrap the same operation."
---

# Decorator pattern

## Procedure

### When to use

Use when independent behaviors such as timing and caching must wrap the same operation.

### Steps

1. Keep the wrapped interface and identify which effects happen before, after, and on failure.

2. Delegate exactly as the contract requires and use scoped cleanup for observations that must finish.

3. Compose wrappers explicitly and document orders that change cache, retry, or audit semantics.

### Common pitfalls

- A wrapper can swallow or translate an exception unintentionally. Preserve the declared failure contract.

- Wrapping retries around accounting can count attempts as requests. Choose the boundary for each metric.

## Verification

- Use a recording delegate to inspect call count, argument identity, result, and failure propagation.

- Reverse two order-sensitive wrappers and confirm the production order yields the intended trace.
