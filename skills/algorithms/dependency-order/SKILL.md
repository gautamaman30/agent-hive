---
name: dependency-order
description: "Use for tasks involving topological, dependency graph, dag."
---

# Dependency order

## Procedure

Track indegrees across the full graph and emit each ready node once. Describe the cycle when scheduling cannot progress.

## Verification

Check duplicate edges, multiple roots, a cycle, and a dependency missing from the graph.
