---
name: outbox-relay
description: "Use when a committed database change must produce an event despite failures between storage and messaging."
---

# Outbox relay

## Procedure

### When to use

Use when a committed database change must produce an event despite failures between storage and messaging.

### Steps

1. Write the state change and a stable event record in the same database transaction. Include event version and the business key required for downstream ordering.

2. Have a relay claim committed events in bounded batches and publish with the recorded event ID. Record acknowledgement and retry uncertain publishes.

3. Deduplicate consumer effects by event ID and define retention, backlog alerts, and a policy for permanently invalid events.

### Common pitfalls

- Recording sent before broker acknowledgement can lose events. Save progress after confirmation and expect duplicate publication.

- Multiple relay workers can reorder events with the same business key. Serialize or partition by key when consumers depend on order.

## Verification

- Kill the relay after broker acceptance and before recording acknowledgement. Verify it republishes the same ID and the consumer applies one effect.

- Roll back the source transaction and assert neither the change nor its event is visible. Check backlog drains after broker recovery.
