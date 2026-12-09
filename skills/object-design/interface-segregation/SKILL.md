---
name: interface-segregation
description: "Use when clients implement dummy methods or depend on capabilities they never call."
---

# Interface segregation

## Procedure

### When to use

Use when clients implement dummy methods or depend on capabilities they never call.

### Steps

1. Map each client to the operations it uses and identify cohesive capability groups.

2. Extract the smallest interface each client can depend on and let full implementations satisfy several interfaces.

3. Migrate one client and its test double at a time while retaining an adapter for existing consumers.

### Common pitfalls

- One interface per method can obscure an invariant. Keep operations that must be used together in one contract.

- Throwing unsupported-operation errors defers capability mistakes to runtime. Expose the narrower static capability.

## Verification

- Compile a read-only client against an implementation with no write operation.

- Change the write contract and confirm read-only clients and their doubles require no edits.
