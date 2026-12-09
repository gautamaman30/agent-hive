---
name: streaming-algorithms
description: "Use when an aggregate must be estimated in one pass with bounded working storage."
---

# Streaming algorithms

## Procedure

### When to use

Use when an aggregate must be estimated in one pass with bounded working storage.

### Steps

1. Define the memory budget, error tolerance, and update rule. Handle unknown stream length and reproducible randomness.

2. Select a summary whose guarantee matches the output, such as a uniform reservoir or a frequency sketch.

3. Size it from the error target. Define the update counter, seed ownership, and any merge assumptions.

### Common pitfalls

- Sampling each arriving item with constant probability can exceed capacity. Use the correct inclusion rule for the reservoir.

- Adding incompatible sketches silently corrupts estimates. Check dimensions and hash seeds before merging.

## Verification

- Compare estimates with exact counts under skew and repeated input.

- Across independent seeds, measure sample inclusion by stream position or observed frequency error against the stated guarantee.
