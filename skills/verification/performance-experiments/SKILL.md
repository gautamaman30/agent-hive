---
name: performance-experiments
description: "Use when choosing between implementations based on latency, throughput, or resource cost."
---

# Performance experiments

## Procedure

### When to use

Use when choosing between implementations based on latency, throughput, or resource cost.

### Steps

1. Choose a representative workload, warm-up policy, and stable environment; separate setup from measured work.

2. Define a primary metric and an acceptable regression before collecting samples.

3. Vary run order, isolate noisy neighbors, and report both the input mix and independent trial count.

### Common pitfalls

- Repeating one warm input hides cache misses. Include the expected working set and cold-start fraction.

- A faster incorrect implementation wins a naive benchmark. Validate outputs outside the timed region.

## Verification

- Repeat independent trials and report variation and effect size.

- Compare effect size to run-to-run spread and rerun with the largest supported input.
