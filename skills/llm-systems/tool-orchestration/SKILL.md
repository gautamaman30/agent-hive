---
name: tool-orchestration
description: "Use when a model chooses among tools and the harness must validate, dispatch, and correlate their calls."
---

# Tool orchestration

## Procedure

### When to use

Use when a model chooses among tools and the harness must validate, dispatch, and correlate their calls.

### Steps

1. Define tool input, result, error, and cancellation contracts. Persist side-effect identities before retrying calls.

2. Resolve each requested tool through a trusted registry and validate its arguments and caller scope.

3. Correlate each result with its call ID and return structured status distinguishing rejection, uncertainty, and completion.

### Common pitfalls

- Parallel dispatch can reorder dependent effects. Serialize calls sharing an ordered resource.

- A timeout may conceal a completed effect. Look up the logical operation before trying again.

## Verification

- Replay a failed response after a successful side effect and verify the operation occurs once.

- Return parallel tool replies in reverse order and confirm each model-visible result is attached to the original call.
