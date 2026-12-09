---
name: parameter-object
description: "Use when several call sites repeatedly pass a coherent set of related values in positional order."
---

# Parameter object

## Procedure

### When to use

Use when several call sites repeatedly pass a coherent set of related values in positional order.

### Steps

1. Trace which parameters vary together and separate unrelated flags or call-specific dependencies.

2. Give the group a domain name, named fields, and validation for its cross-field invariants.

3. Translate legacy arguments at the public boundary and migrate internal callers incrementally.

### Common pitfalls

- A mutable parameter bag can change while queued. Capture an immutable request where delayed execution occurs.

- Treating absent and empty as equal may alter defaults. Preserve the old distinction in construction.

## Verification

- Compare old and new entry points on omitted values, zero, and contradictory options.

- Swap two formerly adjacent numeric arguments in a fixture and verify named construction prevents the ambiguity.
