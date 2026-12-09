---
name: stream-backpressure
description: "Use when producer speed can exceed the capacity of a reader, transform, or network sink."
---

# Stream backpressure

## Procedure

### When to use

Use when producer speed can exceed the capacity of a reader, transform, or network sink.

### Steps

1. Propagate consumer capacity upstream and bound queued bytes across transforms. Make cancellation unblock producers.

2. Inventory buffers across the entire pipeline and express capacity in bytes for variable-size items.

3. Pause input on downstream saturation, resume after drain, and propagate errors in both directions.

### Common pitfalls

- Bounding only item count permits large items to exhaust memory. Limit individual and aggregate bytes.

- Waiting for drain alone hangs after a closed sink. Wake blocked producers on close and cancellation too.

## Verification

- Throttle the consumer and verify a stable memory ceiling.

- Disconnect a slow consumer while the producer is paused and verify the task ends and buffered bytes are released.
