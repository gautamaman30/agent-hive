---
name: shortest-path
description: "Use when returning minimum path cost or a corresponding route between graph vertices."
---

# Shortest path

## Procedure

### When to use

Use when returning minimum path cost or a corresponding route between graph vertices.

### Steps

1. Establish edge weight assumptions and choose BFS, Dijkstra, or relaxation accordingly. Preserve predecessor information if paths are returned.

2. Inspect the actual weight domain. Use a FIFO frontier for unit cost, a minimum queue for nonnegative cost, or a negative-edge algorithm where needed.

3. Relax outgoing edges from reachable vertices and update the predecessor only when the chosen distance improves.

### Common pitfalls

- A stale queue entry can expand a vertex repeatedly. Compare its popped distance with the best recorded value.

- A reachable negative cycle may make the optimum undefined. Detect and report affected destinations explicitly.

## Verification

- Compare tiny graphs with an all-pairs reference and exercise unreachable vertices.

- Sum the edges in each returned route and compare with its reported cost on a graph with tied optima.
