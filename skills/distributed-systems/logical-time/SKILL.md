---
name: logical-time
description: "Use when concurrent edits need a causal order across hosts with independent clocks."
---

# Logical time

## Procedure

### When to use

Use when concurrent edits need a causal order across hosts with independent clocks.

### Steps

1. Record causality independently of wall-clock time. Choose how concurrent updates are represented and resolved.

2. Choose scalar timestamps for an order extending causality or version vectors when concurrency must be detected.

3. Increment local state at events and merge received state according to the clock representation.

### Common pitfalls

- Sorting wall timestamps can invert cause and effect. Carry causal metadata with messages.

- Treating equal scalar counters as the same event loses updates. Preserve unique event and replica identities.

## Verification

- Reorder concurrent events and verify causal predecessors still apply first.

- Deliver two independent edits in opposite orders and check that both are retained or resolved by the specified rule.
