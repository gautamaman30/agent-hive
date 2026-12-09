---
name: move-method
description: "Use when a method reads another object's state repeatedly to make a decision owned there."
---

# Move method

## Procedure

### When to use

Use when a method reads another object's state repeatedly to make a decision owned there.

### Steps

1. Trace all fields, collaborators, and overrides used by the method and identify the natural data owner.

2. Move the calculation to that owner with explicit arguments for dependencies it still needs.

3. Keep the old entry point forwarding until all dispatch paths and consumers are accounted for.

### Common pitfalls

- Moving across a transaction boundary changes consistency. Preserve the snapshot used by the calculation.

- Bypassing a subclass override can silently change behavior. Check virtual dispatch before changing call sites.

## Verification

- Run fixtures with multiple owner instances and a customized implementation and compare effects and results.

- Inspect the resulting dependency direction and confirm callers can stop accessing the owner's internal fields.
