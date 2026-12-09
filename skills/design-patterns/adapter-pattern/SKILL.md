---
name: adapter-pattern
description: "Use when a consumer contract and an existing dependency differ in names, types, units, or failure behavior."
---

# Adapter pattern

## Procedure

### When to use

Use when a consumer contract and an existing dependency differ in names, types, units, or failure behavior.

### Steps

1. Write examples in the consumer's vocabulary and map each field and error to the dependency.

2. Perform translation at a single boundary, including resource ownership and cancellation.

3. Preserve information needed for diagnostics while returning errors in the consumer's declared form.

### Common pitfalls

- A method rename alone misses unit and lifecycle differences. Validate semantics on both sides.

- Silently supplying a missing vendor capability can corrupt outcomes. Return a defined unsupported result.

## Verification

- Run the consumer contract with real serialized vendor examples for success and failure.

- Test the largest convertible value and an unmappable vendor response.
