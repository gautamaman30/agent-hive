---
name: dependency-order
description: "Use when prerequisites constrain the order of builds, migrations, or scheduled work."
---

# Dependency order

## Procedure

### When to use

Use when prerequisites constrain the order of builds, migrations, or scheduled work.

### Steps

1. Track indegrees across the full graph and emit each ready node once. Describe the cycle when scheduling cannot progress.

2. Normalize edge direction and decide whether repeated prerequisites count as one relationship.

3. Queue all zero-indegree vertices. On removal decrement each outgoing edge and release newly ready dependents.

### Common pitfalls

- Reversing an edge can produce a plausible but unusable order. Check each prerequisite precedes its consumer.

- Unemitted vertices can include descendants of a cycle. Trace a back edge before naming the cycle members.

## Verification

- Check duplicate edges, multiple roots, a cycle, and a dependency missing from the graph.

- For independent roots accept any valid order unless stable ordering is part of the contract.
