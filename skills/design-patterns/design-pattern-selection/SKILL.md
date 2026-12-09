---
name: design-pattern-selection
description: "Use when a proposed pattern should solve a recurring design pressure in a particular module."
---

# Design pattern selection

## Procedure

### When to use

Use when a proposed pattern should solve a recurring design pressure in a particular module.

### Steps

1. Describe the behavior that varies, the expected frequency of change, and who owns state and dependencies.

2. Compare a direct design with one pattern that isolates that pressure. Consider a strategy for interchangeable rules, an adapter for incompatible contracts, or a decorator for stackable behavior.

3. Write a small example of the caller API, lifecycle, and error path before introducing additional types.

### Common pitfalls

- Naming a pattern prematurely can turn incidental complexity into an interface. Map each role to an observed responsibility.

- Combining patterns can spread one decision across several levels. Check that the change the design protects remains local.

## Verification

- Implement a representative variant and compare the number of caller and implementation edits needed in each design.

- Test one normal call and one failure through the public API to confirm the pattern preserves observable guarantees.
