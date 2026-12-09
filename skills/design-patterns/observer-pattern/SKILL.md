---
name: observer-pattern
description: "Use when multiple independent subscribers react to changes in one publisher."
---

# Observer pattern

## Procedure

### When to use

Use when multiple independent subscribers react to changes in one publisher.

### Steps

1. Define event payload, ordering, delivery timing, and whether current state accompanies subscription.

2. Return a disposal handle and establish how dispatch handles unsubscribe or subscribe during notification.

3. Choose an error policy so a failing subscriber cannot accidentally suppress required notifications.

### Common pitfalls

- Strong references can retain discarded views. Dispose subscriptions at their owning lifecycle boundary.

- A listener mutating the subscriber list can skip another listener. Dispatch against explicit snapshot semantics.

## Verification

- Unsubscribe during dispatch and verify both current and next notification sets match the contract.

- Fail one subscriber, dispose another twice, and inspect delivery counts and retained listener count.
