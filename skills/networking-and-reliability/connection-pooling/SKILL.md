---
name: connection-pooling
description: "Use when repeated connections add overhead but unbounded reuse or concurrency strains a service."
---

# Connection pooling

## Procedure

### When to use

Use when repeated connections add overhead but unbounded reuse or concurrency strains a service.

### Steps

1. Bound open and idle connections and define ownership on checkout, timeout, and shutdown.

2. Choose pool limits per destination and bound queue wait, idle lifetime, and checkout time.

3. Return healthy connections after complete response handling and discard broken or half-consumed ones.

### Common pitfalls

- Holding a connection while awaiting another checkout can exhaust a small pool. Shorten lease scope.

- Leaking on a cancellation path reduces capacity over time. Place release or discard in guaranteed cleanup.

## Verification

- Run concurrent requests through failures and confirm pool capacity recovers.

- Cancel requests during response reads and verify a later wave reaches full configured concurrency.
