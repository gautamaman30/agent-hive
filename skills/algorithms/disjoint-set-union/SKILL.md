---
name: disjoint-set-union
description: "Use when repeatedly merging groups and asking whether two elements belong to the same group."
---

# Disjoint-set union

## Procedure

### When to use

Use when repeatedly merging groups and asking whether two elements belong to the same group.

### Steps

1. Map each known item to an initial singleton and define behavior for absent or new items.

2. Maintain parent links and merge roots by size or rank. Compress paths when lookups may mutate the structure.

3. Track component count and metadata at roots, updating them only after a merge of distinct roots.

### Common pitfalls

- Incrementing rank on every merge invalidates its intended meaning. Update it only according to the selected rule.

- Path compression mutates parent links and complicates rollback. Use a rollback-compatible variant if undo is required.

## Verification

- Compare a sequence of unions and queries with a small graph traversal reference.

- Repeat merges and self-unions to confirm component count and size stay consistent.
