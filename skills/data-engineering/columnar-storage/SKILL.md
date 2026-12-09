---
name: columnar-storage
description: "Use when analytic queries read a small subset of columns or a bounded time range from large datasets."
---

# Columnar storage

## Procedure

### When to use

Use when analytic queries read a small subset of columns or a bounded time range from large datasets.

### Steps

1. Choose row-group sizing, encoding, and partitioning based on scan predicates and projected columns.

2. Estimate predicate selectivity and choose partition keys that prune files without fragmenting writes.

3. Size row groups for useful min/max statistics and measure compression and decoding cost per projected column.

### Common pitfalls

- High-cardinality partitions create many tiny files. Compact or partition on a coarser dimension.

- Metadata pruning fails on interleaved values. Cluster on a frequent range filter before measuring benefits.

## Verification

- Measure bytes read and predicate pruning under selective and full scans.

- Run the same aggregate with narrow and wide projections and inspect physical bytes read and skipped row groups.
