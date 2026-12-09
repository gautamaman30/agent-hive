---
name: liskov-substitution
description: "Use when callers rely on a base interface and a subtype changes valid inputs, effects, or guarantees."
---

# Liskov substitution

## Procedure

### When to use

Use when callers rely on a base interface and a subtype changes valid inputs, effects, or guarantees.

### Steps

1. Write the base contract in caller terms, including preconditions, postconditions, invariants, and observable failures.

2. Run the same caller examples with both implementations. Look for stronger subtype preconditions or weaker postconditions.

3. Split incompatible capabilities or use composition when the subtype cannot meet the base guarantee.

### Common pitfalls

- Matching method signatures can conceal changed semantics. Include effects and exception behavior in the contract.

- A test that branches on subtype masks violations. Exercise the same public caller without type checks.

## Verification

- Pass each implementation through a caller that uses boundary-valid base inputs and compare promised outcomes.

- Check a sequence of operations preserving the base invariant, including failure followed by another valid call.
