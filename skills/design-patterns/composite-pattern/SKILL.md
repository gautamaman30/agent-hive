---
name: composite-pattern
description: "Use when leaves and groups need a common operation over a part-whole hierarchy."
---

# Composite pattern

## Procedure

### When to use

Use when leaves and groups need a common operation over a part-whole hierarchy.

### Steps

1. Define a common operation and specify empty-group identity and child traversal order.

2. Keep child ownership and structural edits on container types and delegate operations recursively or iteratively.

3. Decide whether sharing children is legal and guard insertion against cycles where a tree is required.

### Common pitfalls

- Putting add-child on leaves creates unsupported methods. Keep container mutation outside the shared read interface.

- A shared child may be counted twice. Specify whether results count occurrences or unique objects.

## Verification

- Compare an aggregate on nested groups with an explicit traversal of their leaves.

- Try an empty group and a proposed ancestor insertion and inspect the aggregate and structural validation.
