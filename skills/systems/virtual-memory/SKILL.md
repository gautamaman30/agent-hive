---
name: virtual-memory
description: "Use when a process maps large files or consumes more address space than physical memory."
---

# Virtual memory

## Procedure

### When to use

Use when a process maps large files or consumes more address space than physical memory.

### Steps

1. Estimate resident and virtual footprint independently and inspect access locality under memory pressure.

2. Measure mapping sizes, resident pages, page faults, and I/O during the actual access pattern.

3. Distinguish first-touch cost from steady state and compare sequential and sparse random access.

### Common pitfalls

- Virtual size includes untouched reservations. Track resident and dirty pages to estimate pressure.

- Warm cache benchmarks hide cold faults. State cache conditions and record major versus minor faults where available.

## Verification

- Compare cold and warm access and record page faults at target input size.

- Touch a sparse subset then the full mapping and correlate resident growth and fault counts with pages accessed.
