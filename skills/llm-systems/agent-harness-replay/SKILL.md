---
name: agent-harness-replay
description: "Use when changing an agent harness and checking how it handles recorded tool responses and failures."
---

# Agent harness replay

## Procedure

### When to use

Use when changing an agent harness and checking how it handles recorded tool responses and failures.

### Steps

1. Build a versioned fixture from a sanitized trace and a known starting state. Keep model messages, ordered tool calls, responses, errors, and timing needed to exercise the harness behavior.

2. Replay model and tool responses through stubs at their real interfaces. Match meaningful function names, arguments, and call identities, substitute volatile values only where irrelevant, and fail on unexpected or unused fixture events.

3. Assert the resulting state, error propagation, retries, and allowed side effects. Use a separate live evaluation for changes in model decisions and use replay to attribute deterministic harness regressions.

### Common pitfalls

- Stubbing inside the code under test can bypass approval, serialization, or timeout behavior. Place stubs beyond the boundary the replay is meant to exercise.

- Accepting every live call that lacks a fixture hides regressions and can repeat side effects. Keep replay offline and reject unmatched requests with their position and a sanitized trace diff.

## Verification

- Replay a tool timeout and an error response followed by recovery. Assert the specific surfaced error, bounded retry behavior, final state, and expected number of recorded effects.

- Replay the same fixture twice from clean state and compare normalized results. Change an expected call argument and confirm replay fails at that call with an actionable mismatch.
