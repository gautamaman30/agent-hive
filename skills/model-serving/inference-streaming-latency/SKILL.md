---
name: inference-streaming-latency
description: "Use when a streamed model response starts late, pauses midstream, or keeps consuming resources after cancellation."
---

# Inference streaming latency

## Procedure

### When to use

Use when a streamed model response starts late, pauses midstream, or keeps consuming resources after cancellation.

### Steps

1. Measure client send to first content, gaps between content chunks, and time to terminal outcome with monotonic clocks. Correlate them with server queue, prefill, decode, and flush timing. Report tail percentiles by input length and concurrency.

2. Compare direct and proxied streams under realistic load to locate buffering, compute delays, and slow clients. Bound each stream's outgoing buffer and define what happens when a client stops reading.

3. Propagate disconnects and deadlines to the generation scheduler. Stop generation, release request resources, and record completion, timeout, and cancellation distinctly, including requests that end before the first content.

### Common pitfalls

- Headers and keepalives can arrive before useful output. Time the first non-empty content and measure token gaps only when token timing is available. [NVIDIA inference benchmark metrics](https://docs.nvidia.com/nim/benchmarking/llm/1.0.0/metrics)

- A proxy can buffer chunks even while the server flushes promptly. Compare timestamps at the client and the server before tuning batch size or model parameters.

## Verification

- Run normal, long-prompt, and throttled-client requests through the production-like proxy. Assert first-content and chunk-gap limits, bounded buffers, and stable latency for other clients.

- Cancel one request while queued and another after its first chunk. Assert that queued work is removed or generation stops within budget, resources are released, and each request records a cancellation.
