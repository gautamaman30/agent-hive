---
name: durable-agent-execution
description: "Use when a worker can disappear between choosing a tool, dispatching it, and recording the result."
---

# Durable agent execution

## Procedure

### When to use

Use when a worker can disappear between choosing a tool, dispatching it, and recording the result.

### Steps

1. Persist the run ID, workflow version, step position, chosen arguments, and logical operation key before dispatch. Replay completed decision results on restart.

2. Send the stable key with the request. Require destination-side atomic deduplication tied to canonical inputs, then checkpoint the returned receipt before advancing.

3. Resume the requested run under a conditional claim. If an uncertain effect can no longer be deduplicated, reconcile it with the destination before retrying.

### Common pitfalls

- Replanning a committed decision can select a different tool. Return the stored choice on replay and compare its arguments at dispatch.

- Marking a remote call complete locally before sending can lose work. Persist pending intent and recover its receipt from the effect owner.

## Verification

- Kill the worker after recording the decision and before dispatch. Resume in a new process and observe one model call and the originally chosen arguments.

- Kill it after remote success but before checkpointing the receipt. Resume that run and redeliver the event concurrently. Assert one external effect, the same receipt for both deliveries, and rejection of changed inputs under the same key. [AWS durable execution idempotency](https://docs.aws.amazon.com/lambda/latest/dg/durable-execution-idempotency.html)
