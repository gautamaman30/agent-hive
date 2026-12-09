---
name: observability
description: "Use when an operation crosses services or agent restarts and its final status hides the failed attempt."
---

# Observability

## Procedure

### When to use

Use when an operation crosses services or agent restarts and its final status hides the failed attempt.

### Steps

1. Propagate stable operation IDs across boundaries and record duration, outcome, and ownership at each hop.

2. Persist the run and logical operation IDs. Start a distinct span per attempt with tool name, outcome, duration, and parent or trace link.

3. Attach the failure before scheduling the retry and group spans across restarts by stable identity. Redact arguments before export.

### Common pitfalls

- Overwriting a failure with the final success hides retry cost. Keep both attempts and their ordering.

- Per-run metric labels grow without bound. Keep high-cardinality identifiers in trace records and use bounded metric dimensions.

## Verification

- Follow a single failing request through logs and verify metrics retain bounded cardinality.

- Time out a tool call, restart the worker, and succeed on retry. One run lookup must return distinct ordered spans with the original error and the final success. [OpenAI Agents SDK tracing](https://openai.github.io/openai-agents-python/tracing/)
