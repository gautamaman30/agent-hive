---
name: approximate-neighbors
description: "Use when exact nearest-neighbor search misses latency or scale targets and recall can be traded for cost."
---

# Approximate neighbors

## Procedure

### When to use

Use when exact nearest-neighbor search misses latency or scale targets and recall can be traded for cost.

### Steps

1. Choose distance metric and normalization, then build an exact reference for a representative subset.

2. Fix the distance definition, corpus snapshot, and query distribution before building the index.

3. Tune construction parameters separately from query-time search effort and record memory requirements.

### Common pitfalls

- Normalizing only queries invalidates cosine comparisons. Apply the index's metric convention on both sides.

- Measuring recall only on indexed training vectors favors exact self-hits. Sample independent queries and exclude self when appropriate.

## Verification

- Sweep search effort and report recall versus memory and latency.

- Compare returned IDs to exhaustive top-k under filters, including sparse eligible sets and tied distances.
