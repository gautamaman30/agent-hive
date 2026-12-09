---
name: agent-evaluation
description: "Use when an agent reports task completion and an independent check must establish what actually changed."
---

# Agent evaluation

## Procedure

### When to use

Use when an agent reports task completion and an independent check must establish what actually changed.

### Steps

1. Score final environment state and allowed side effects. Capture tool traces so failures can be assigned to a decision or tool.

2. Define each criterion as a user-observable outcome, include prohibited side effects, and seed a reproducible environment.

3. Run an end-to-end check for each open criterion and attach the result to the exact revision before closing it.

### Common pitfalls

- A confident reviewer or passing unit suite can hide a broken workflow. Keep the item open when its end-to-end check fails.

- Reusing green evidence after editing can certify stale behavior. Invalidate revision-bound evidence and rerun the affected checks.

## Verification

- Replay tasks with deterministic tools and compare repeated runs for variance.

- Make the end-to-end check fail while the agent reports success. Restart and inspect the open item. Repair it and require a fresh pass on the repaired revision before closure. [Anthropic on end-to-end harness checks](https://www.anthropic.com/research/effective-harnesses-for-long-running-agents)
