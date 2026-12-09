---
name: sql-plan-analysis
description: "Use when a SQL query is slow, consumes excess resources, or changes performance with different arguments."
---

# SQL plan analysis

## Procedure

### When to use

Use when a SQL query is slow, consumes excess resources, or changes performance with different arguments.

### Steps

1. Collect the query shape, representative bind values, schema, index definitions, and existing latency evidence.

2. Inspect estimated and actual rows per node in a safe dataset. Find the first major row-estimation mismatch or expensive operation, including loops and sorts.

3. Change one factor such as predicates, statistics, indexing, or join shape, then compare plans on representative skew and concurrency.

### Common pitfalls

- An analyzed plan executes the statement on common engines. Use a safe fixture or rollback-compatible testing when effects are possible.

- One fast cached execution can mask wrong estimates for skewed values. Compare several representative parameter ranges and cache states.

## Verification

- Compare elapsed time, rows, and relevant I/O before and after, and verify returned values and ordering stay within the contract.

- Test a selective and a broad query case, then check write overhead or extra storage if an index was added.
