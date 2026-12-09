---
name: valid-construction
description: "Use when callers must remember an undocumented sequence of setters or initialization calls."
---

# Valid construction

## Procedure

### When to use

Use when callers must remember an undocumented sequence of setters or initialization calls.

### Steps

1. List fields needed for a usable object and distinguish construction-time validation from later state changes.

2. Build a validated instance in one factory or constructor and expose partial state only inside that boundary.

3. Represent legitimately distinct lifecycle phases with separate capabilities or explicit states.

### Common pitfalls

- A constructor that publishes itself early exposes half-built state. Delay registration until validation succeeds.

- Replacing required fields with nullable defaults still permits misuse. Require values or represent absence explicitly.

## Verification

- Try every missing required input and verify no usable or registered instance escapes.

- Call the first normal operation immediately after successful creation without any extra initialization.
