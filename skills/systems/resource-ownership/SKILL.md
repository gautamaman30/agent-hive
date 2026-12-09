---
name: resource-ownership
description: "Use when a function acquires handles, memory, subscriptions, or leases with failure paths."
---

# Resource ownership

## Procedure

### When to use

Use when a function acquires handles, memory, subscriptions, or leases with failure paths.

### Steps

1. Assign a single owner to each acquired resource and pair release with every exit path.

2. Record who owns each resource after acquisition, transfer, or partial initialization.

3. Register cleanup immediately and release in reverse dependency order where necessary.

### Common pitfalls

- Returning a borrowed handle can outlive its owner. Document the borrow or transfer ownership explicitly.

- Independent cleanup paths can release the same handle twice. Centralize release or mark ownership as transferred.

## Verification

- Inject failure after acquisition and check open handles return to baseline.

- Fail the second acquisition in a sequence and verify the first is released exactly once.
