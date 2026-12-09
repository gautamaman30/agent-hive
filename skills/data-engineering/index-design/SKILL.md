---
name: index-design
description: "Use when a query scans or sorts many more records than it returns."
---

# Index design

## Procedure

### When to use

Use when a query scans or sorts many more records than it returns.

### Steps

1. Match index ordering to equality filters, range filters, and requested sort order. Account for write amplification.

2. Record filter selectivity, projection, and required order for frequent parameter values.

3. Compare candidate composite indexes against actual plans and measure maintenance cost on writes.

### Common pitfalls

- A tiny development table favors scans. Use production-like row counts and skew.

- A range predicate can limit use of later index columns for ordering. Inspect the actual sort and scan nodes.

## Verification

- Compare execution plans and rows scanned on representative cardinalities.

- Capture rows examined per returned row for common and rare keys before retaining an index.
