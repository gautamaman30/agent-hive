---
name: delivery-semantics
description: "Use when choosing what a queue consumer promises after crashes, redelivery, or lost acknowledgements."
---

# Delivery semantics

## Procedure

### When to use

Use when choosing what a queue consumer promises after crashes, redelivery, or lost acknowledgements.

### Steps

1. Locate acknowledgment relative to side effects and model redelivery at each crash point.

2. Draw publish, durable receive, effect, and acknowledgement in order for one message.

3. Assign message identity and decide which omissions or duplicates the consumer contract permits.

### Common pitfalls

- An acknowledgement of receipt may precede durable processing. Distinguish broker receipt from business completion.

- Ordering within a partition does not order unrelated keys. State the ordering scope used by consumers.

## Verification

- Crash after the effect and before acknowledgment; verify the documented duplicate behavior.

- Lose an acknowledgement deliberately and compare delivery count, committed effects, and final broker position.
