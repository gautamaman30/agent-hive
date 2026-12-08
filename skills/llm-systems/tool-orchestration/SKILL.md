---
name: tool-orchestration
description: "Use for tasks involving tool calling, mcp, agent workflow, tool use."
---

# Tool orchestration

## Procedure

Define tool input, result, error, and cancellation contracts. Persist side-effect identities before retrying calls.

## Verification

Replay a failed response after a successful side effect and verify the operation occurs once.
