---
name: optimistic-ui-updates
description: "Use when a UI shows a tentative user change before the server confirms it."
---

# Optimistic UI updates

## Procedure

### When to use

Use when a UI shows a tentative user change before the server confirms it.

### Steps

1. Assign each tentative change a client operation ID and capture the previous durable value or reversible patch.

2. Layer pending changes in order and reconcile acknowledgements with the authoritative server version.

3. On failure remove or repair only the rejected operation and give the user a clear retry path.

### Common pitfalls

- Restoring a full snapshot can erase later changes. Apply rollback to the failed patch and rebuild the visible state.

- Temporary IDs can become broken references. Remap them consistently when the server returns durable IDs.

## Verification

- Deliver two confirmations out of order and ensure the final visible state matches the server.

- Reject the first of two pending changes and confirm the second remains visible and the failure is announced.
