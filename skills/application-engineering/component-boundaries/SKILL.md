---
name: component-boundaries
description: "Use when one feature change repeatedly forces edits across unrelated modules."
---

# Component boundaries

## Procedure

### When to use

Use when one feature change repeatedly forces edits across unrelated modules.

### Steps

1. Group responsibilities by ownership and direction of dependency. Keep shared contracts small and explicit.

2. Follow a request from the public entry point to its data owner and mark each crossing.

3. Move decisions to the module with the information to make them and expose a narrow operation to callers.

### Common pitfalls

- A shared utilities module can hide mutual dependencies. Keep domain-specific decisions with their owner.

- Passing entire storage objects across boundaries leaks representation. Return only the fields callers need.

## Verification

- Trace a representative change and verify unrelated modules need no edits.

- Replace one storage detail and confirm callers compile and pass their existing behavior checks.
