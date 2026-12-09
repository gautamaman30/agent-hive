---
name: state-machines
description: "Use when a workflow's legal next action depends on its persisted lifecycle state."
---

# State machines

## Procedure

### When to use

Use when a workflow's legal next action depends on its persisted lifecycle state.

### Steps

1. List legal states, triggers, guards, and durable effects. Specify how repeated triggers behave.

2. Build a transition table with source state, event, guard, destination, and effects.

3. Persist transitions conditionally against the expected state and make terminal handling explicit.

### Common pitfalls

- A default branch can silently accept invalid events. Return a defined rejection and preserve state.

- An in-memory transition followed by a crash can replay an effect. Persist intent and correlate its receipt.

## Verification

- Traverse transitions including invalid orders, duplicate signals, and restart.

- Drive each legal edge through the public handler and check rejected events produce no state change or effect.
