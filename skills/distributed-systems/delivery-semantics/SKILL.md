---
name: delivery-semantics
description: "Use for tasks involving at least once, exactly once, message delivery."
---

# Delivery semantics

## Procedure

Locate acknowledgment relative to side effects and model redelivery at each crash point.

## Verification

Crash after the effect and before acknowledgment; verify the documented duplicate behavior.
