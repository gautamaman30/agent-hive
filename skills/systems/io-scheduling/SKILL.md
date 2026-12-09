---
name: io-scheduling
description: "Use when multiple request sizes or tenants compete for limited storage throughput."
---

# Io scheduling

## Procedure

### When to use

Use when multiple request sizes or tenants compete for limited storage throughput.

### Steps

1. Budget outstanding operations and batch compatible requests while bounding tail latency and fairness.

2. Classify requests by latency target and estimate the device's useful queue depth.

3. Bound concurrency, merge compatible requests, and schedule service shares for small latency-sensitive work.

### Common pitfalls

- Maximizing sequential bandwidth can starve small reads. Cap batch length and measure per-class wait.

- Counting requests ignores their byte cost. Track outstanding bytes as well as operations.

## Verification

- Measure throughput and high-percentile latency under mixed small and large requests.

- Run a bulk writer beside small random readers and compare reader tail latency and writer progress.
