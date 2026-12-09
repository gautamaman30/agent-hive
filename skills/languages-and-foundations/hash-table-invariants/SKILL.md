---
name: hash-table-invariants
description: "Use when implementing or diagnosing map behavior under custom equality, mutation, or collisions."
---

# Hash table invariants

## Procedure

### When to use

Use when implementing or diagnosing map behavior under custom equality, mutation, or collisions.

### Steps

1. Specify equality and hashing together. Equal keys must have equal hashes and retain lookup identity while stored.

2. Choose and document collision resolution, deletion semantics, and the resize trigger.

3. For resizing, rehash or redistribute all live entries and account for any worst-case individual operation.

### Common pitfalls

- Mutating fields used in the key hash makes entries unfindable. Use immutable keys or remove and reinsert.

- Open-addressed deletion can break a probe chain. Preserve lookup continuity with the selected deletion strategy.

## Verification

- Insert deliberate collisions, delete a middle entry, and verify remaining entries can still be retrieved.

- Exercise multiple resizes with a reference map and compare get, replace, delete, and iteration semantics.
