---
name: single-responsibility
description: "Use when changes from different stakeholders repeatedly collide in one class."
---

# Single responsibility

## Procedure

### When to use

Use when changes from different stakeholders repeatedly collide in one class.

### Steps

1. Read recent changes and group methods by the decision or policy that caused each edit.

2. Identify state and invariants shared by each group. Extract one cohesive responsibility behind the existing entry point.

3. Keep coordination in the original facade until callers can move independently.

### Common pitfalls

- Splitting one method per class scatters a single rule. Keep operations enforcing the same invariant together.

- Grouping by nouns alone misses ownership. Use actual change examples to justify the split.

## Verification

- Change one pricing policy and inspect the touched classes for unrelated persistence or formatting edits.

- Run the original caller scenarios through the facade and compare outputs and side effects.
