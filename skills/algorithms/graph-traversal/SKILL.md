---
name: graph-traversal
description: "Use when visiting a network to enumerate reachable vertices, connected components, or unweighted layers."
---

# Graph traversal

## Procedure

### When to use

Use when visiting a network to enumerate reachable vertices, connected components, or unweighted layers.

### Steps

1. Choose a frontier matching the traversal order and mark nodes at discovery. Account for disconnected and cyclic inputs.

2. Choose adjacency lists or a matrix from graph density and define whether an edge can be followed backwards.

3. Record discovery before queuing a neighbor. Restart from each unseen vertex if the output covers the whole graph.

### Common pitfalls

- Marking on dequeue admits duplicate work at a diamond. Claim the vertex when adding it to the frontier.

- Recursive DFS may overflow on a deep chain. Store explicit frames if traversal depth exceeds the stack limit.

## Verification

- Check a cycle, a diamond, a disconnected vertex, and an empty graph.

- Count visits on a long path and a cycle. Each reachable vertex should enter the frontier once.
