---
name: index-design
description: "Use for tasks involving database index, query plan, composite index."
---

# Index design

## Procedure

Match index ordering to equality filters, range filters, and requested sort order. Account for write amplification.

## Verification

Compare execution plans and rows scanned on representative cardinalities.
