---
name: memory-layout
description: "Use when a hot loop spends much of its time waiting for data or traversing large object graphs."
---

# Memory layout

## Procedure

### When to use

Use when a hot loop spends much of its time waiting for data or traversing large object graphs.

### Steps

1. Measure the hot traversal and compare data layouts at realistic working-set sizes. Account for stride and padding.

2. Measure element size, stride, field usage, and whether traversal follows allocation order.

3. Compare a packed or field-oriented layout on the same workload and account for conversion costs.

### Common pitfalls

- Optimizing for sequential scans can hurt point lookups. Benchmark both access patterns if both matter.

- Adjacent frequently written fields may create false sharing. Check per-thread write locations and cache traffic.

## Verification

- Profile cache behavior and throughput on both cache-resident and larger inputs.

- Sweep array size across cache levels and compare cycles per element with unchanged output.
