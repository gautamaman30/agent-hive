---
name: data-lineage
description: "Use when an output must be explainable or reproducible after its inputs and transformation change."
---

# Data lineage

## Procedure

### When to use

Use when an output must be explainable or reproducible after its inputs and transformation change.

### Steps

1. Record source versions, transform versions, and parameters with published outputs.

2. Assign immutable identifiers to source snapshots, code, schema, and configuration.

3. Write provenance with the output version and keep links through joins and derived partitions.

### Common pitfalls

- A table name can refer to new contents tomorrow. Record snapshot or commit identifiers.

- Logging only successful row counts hides missing source partitions. Record consumed partitions and cutoffs.

## Verification

- Rebuild a sample from recorded inputs and reconcile its provenance and values.

- Choose one output row, trace both sides of a join, and reconstruct its value using only recorded references.
