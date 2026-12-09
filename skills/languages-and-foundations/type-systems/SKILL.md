---
name: type-systems
description: "Use when implementing inference, checking annotations, or explaining inconsistent inferred types."
---

# Type systems

## Procedure

### When to use

Use when implementing inference, checking annotations, or explaining inconsistent inferred types.

### Steps

1. State typing rules and the representation of type variables and substitutions. Detect cycles in unification.

2. Introduce fresh variables at instantiation and apply substitutions throughout the environment.

3. Generalize only at permitted bindings and report errors at the constraint that forced incompatible types.

### Common pitfalls

- Sharing instantiated variables across uses makes polymorphic functions monomorphic. Freshen quantified variables per use.

- Unifying a variable with a type containing itself can diverge. Perform an occurs check for finite types.

## Verification

- Check polymorphic reuse, incompatible branches, and recursive type constraints.

- Apply one inferred identity function at two types, then reject self-application with a finite diagnostic.
