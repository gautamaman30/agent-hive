---
name: asymptotic-complexity
description: "Use when choosing an approach whose runtime or memory must remain tractable as inputs grow."
---

# Asymptotic complexity

## Procedure

### When to use

Use when choosing an approach whose runtime or memory must remain tractable as inputs grow.

### Steps

1. Define independent size parameters and the operation being counted. State the implementation and input assumptions that affect the count.

2. Count loops, recurrence work, or aggregate operations and distinguish worst-case, expected, and amortized bounds.

3. Account for auxiliary storage including call stack and retained intermediates. Keep output size separate when the caller must hold it.

### Common pitfalls

- Independent inputs should not collapse to one size without justification. Use separate terms for items and relationships or queries.

- Library calls can hide linear copying or sorting. Include their contracts in the derivation.

## Verification

- Construct an input that reaches the claimed worst-case bound and trace the operations producing it.

- Measure operation counts while growing one parameter at a time and compare observed scaling against the derivation.
