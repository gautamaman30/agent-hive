---
name: typescript-discriminated-unions
description: "Use when TypeScript represents variants with different required properties or behavior."
---

# TypeScript discriminated unions

## Procedure

### When to use

Use when TypeScript represents variants with different required properties or behavior.

### Steps

1. Define one literal tag per variant and place variant-specific fields only on the appropriate members. Parse untrusted inputs before constructing a union value.

2. Narrow on the tag at consumer branches and return a consistent output type. Use a never assignment on exhaustive internal branches.

3. Add variants through constructors and extend tests for each consumer with distinct behavior.

### Common pitfalls

- Optional fields on one large interface admit contradictory combinations. Represent meaningful variants as separate members.

- Casting parsed JSON to the union suppresses checks without validating input. Decode at the external boundary and handle unknown tags explicitly.

## Verification

- Run the compiler with a temporary new variant and confirm exhaustive consumers reveal missing cases.

- Pass malformed external inputs and valid examples for all tags, observing correct rejection or behavior.
