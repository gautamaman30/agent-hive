---
name: virtual-clock-testing
description: "Use when timer behavior, expiry, or scheduled work makes tests slow or nondeterministic."
---

# Virtual clock testing

## Procedure

### When to use

Use when timer behavior, expiry, or scheduled work makes tests slow or nondeterministic.

### Steps

1. Inject a clock and scheduler with an explicit policy for callbacks due at the same instant.

2. Advance to just before a deadline, observe state, then advance exactly across it and drain due work.

3. Control both elapsed and calendar time sources used by the unit under test.

### Common pitfalls

- Advancing time may leave queued microtasks pending. Drain the scheduler according to its execution contract.

- Mixing a fake clock with real sleeps can hang a test. Route timer creation through the same injected owner.

## Verification

- Check zero delay, simultaneous deadlines, and cancellation immediately before expiry.

- Move calendar time independently of elapsed time and verify monotonic deadlines still expire as specified.
