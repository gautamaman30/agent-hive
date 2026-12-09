---
name: inference-batching
description: "Use when a serving worker combines requests to raise utilization under a latency target."
---

# Inference batching

## Procedure

### When to use

Use when a serving worker combines requests to raise utilization under a latency target.

### Steps

1. Choose batch admission by token count and memory headroom. Separate queueing delay from model execution.

2. Measure input and expected output lengths and budget padded or packed tokens per batch.

3. Set a maximum queue wait and release memory reservations on completion or cancellation.

### Common pitfalls

- A fixed request count can exhaust memory on long prompts. Admit against token and cache capacity.

- A throughput-only benchmark hides queue starvation. Measure time to first output for short arrivals behind long ones.

## Verification

- Benchmark short and long requests together and report throughput and tail latency.

- Compare mixed-load p95 wait, execution time, and completed tokens per second against single-request serving.
