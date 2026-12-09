---
name: open-closed-principle
description: "Use when each supported variant requires edits to the same stable dispatch or business policy."
---

# Open closed principle

## Procedure

### When to use

Use when each supported variant requires edits to the same stable dispatch or business policy.

### Steps

1. Collect two real variants and identify the operation whose contract stays stable.

2. Extract the varying implementation and compose the supported variants at a single assembly point.

3. Define behavior for unknown or ambiguous variants, including who owns registration.

### Common pitfalls

- A speculative extension point can expose private details. Design against the demonstrated variations.

- Multiple matching handlers make behavior order dependent. Enforce uniqueness or define precedence explicitly.

## Verification

- Add a third variant through the registration path and run existing variant contracts unchanged.

- Try duplicate registration and an unknown variant and inspect the documented errors.
