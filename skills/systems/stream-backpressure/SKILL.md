---
name: stream-backpressure
description: "Use for tasks involving backpressure, slow consumer, stream buffer."
---

# Stream backpressure

## Procedure

Propagate consumer capacity upstream and bound queued bytes across transforms. Make cancellation unblock producers.

## Verification

Throttle the consumer and verify a stable memory ceiling.
