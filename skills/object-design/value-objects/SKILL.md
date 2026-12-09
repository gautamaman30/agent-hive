---
name: value-objects
description: "Use when several fields form a domain value whose equality should depend on its contents."
---

# Value objects

## Procedure

### When to use

Use when several fields form a domain value whose equality should depend on its contents.

### Steps

1. Specify valid construction, canonical representation, equality, and hashing together.

2. Validate once at construction and expose operations that return new valid values.

3. Define serialization and comparison behavior for equivalent representations, units, or scales.

### Common pitfalls

- Using mutable fields in a hash key can strand a map entry. Freeze equality-relevant state.

- Comparing bare amounts ignores currency or unit. Include the domain dimensions in equality.

## Verification

- Construct equivalent values independently, look one up with the other, and verify equal hashes.

- Round-trip a value through storage and reject a mixed-unit operation the domain forbids.
