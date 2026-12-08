---
name: optimistic-concurrency
description: "Use for tasks involving compare and swap, version conflict, optimistic lock."
---

# Optimistic concurrency

## Procedure

Attach a version to every write and condition replacement on the observed version. Define conflict handling for callers.

## Verification

Race two writers from one version and verify only one update commits.
