---
name: resource-ownership
description: "Use for tasks involving file descriptor, resource leak, ownership, handle leak."
---

# Resource ownership

## Procedure

Assign a single owner to each acquired resource and pair release with every exit path.

## Verification

Inject failure after acquisition and check open handles return to baseline.
