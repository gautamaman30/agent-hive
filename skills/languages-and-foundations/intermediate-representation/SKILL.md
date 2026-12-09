---
name: intermediate-representation
description: "Use when a compiler transformation introduces blocks, values, or control-flow edges."
---

# Intermediate representation

## Procedure

### When to use

Use when a compiler transformation introduces blocks, values, or control-flow edges.

### Steps

1. Make control flow and value definitions explicit and validate dominance and use-def invariants after each pass.

2. List each block's terminator, predecessors, and live value definitions before editing.

3. Update successor operands or phi entries whenever an incoming edge is added, removed, or split.

### Common pitfalls

- A definition in one arm does not dominate a join. Merge values at the join explicitly.

- Deleting a block can leave exception edges dangling. Inspect exceptional as well as normal successors.

## Verification

- Verify the IR after branch joins, loops, and unreachable block removal.

- Run the verifier after each pass and compare interpreter results on a diamond with a loop back edge.
