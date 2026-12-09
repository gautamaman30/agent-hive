---
name: composition-over-inheritance
description: "Use when subclasses inherit implementation solely to reuse behavior or need combinations along several axes."
---

# Composition over inheritance

## Procedure

### When to use

Use when subclasses inherit implementation solely to reuse behavior or need combinations along several axes.

### Steps

1. List the inherited operations actually used and the assumptions about base initialization and hooks.

2. Extract the reusable behavior into a collaborator with a small contract.

3. Delegate from the public type and migrate one behavior combination at a time.

### Common pitfalls

- Forwarding every base method recreates the coupling. Expose only operations that belong to the containing type.

- A collaborator with hidden mutable sharing changes isolation. Give each owner the appropriate lifetime.

## Verification

- Exercise two independent combinations of component behavior without defining a new subclass for each.

- Check construction, cleanup, and error propagation against the former public behavior.
