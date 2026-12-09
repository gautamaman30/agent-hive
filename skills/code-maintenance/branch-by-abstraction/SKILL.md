---
name: branch-by-abstraction
description: "Use when replacing an internal implementation across multiple releases while callers remain active."
---

# Branch by abstraction

## Procedure

### When to use

Use when replacing an internal implementation across multiple releases while callers remain active.

### Steps

1. Introduce a narrow seam around the old behavior and move callers behind it incrementally.

2. Implement the replacement and compare read-only outputs or replay an isolated workload before switching traffic.

3. Select the implementation at one boundary and retire the old path after migration and rollback windows close.

### Common pitfalls

- Shadowing live writes doubles effects. Use an isolated sink or compare the proposed intent before dispatch.

- A switch after incompatible storage changes cannot roll back. Plan dual-read or reversible formats before cutover.

## Verification

- Route a small cohort through each implementation and compare results on the same fixture.

- Switch the cohort back after creating data on the new path and confirm the old path can still serve it.
