---
name: cpu-profiling
description: "Use when CPU load limits throughput and the costly function or call path is uncertain."
---

# Cpu profiling

## Procedure

### When to use

Use when CPU load limits throughput and the costly function or call path is uncertain.

### Steps

1. Capture CPU samples on a representative workload and attribute exclusive cost separately from call frequency.

2. Record workload, concurrency, sampling duration, and symbol information for reproducible profiles.

3. Separate self time from inclusive stacks and optimize a path with meaningful total contribution.

### Common pitfalls

- Frequent calls can each be cheap. Combine sample share with invocation counts before changing a function.

- Wall-clock blocking can resemble CPU work in some profilers. Check sample type and on-CPU utilization.

## Verification

- Repeat the benchmark with the same inputs and check correctness alongside CPU time.

- Compare profiles and completed operations per CPU second under the same workload after the change.
