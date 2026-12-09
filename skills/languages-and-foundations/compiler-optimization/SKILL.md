---
name: compiler-optimization
description: "Use when folding, moving, or eliminating instructions in a compiler pass."
---

# Compiler optimization

## Procedure

### When to use

Use when folding, moving, or eliminating instructions in a compiler pass.

### Steps

1. Prove rewrite preconditions including overflow, evaluation order, exceptions, and effects.

2. Write the exact input semantics and side conditions that make the rewrite legal.

3. Match those conditions in the pass and leave ambiguous instructions unchanged.

### Common pitfalls

- Reassociation changes floating-point rounding. Require appropriate arithmetic semantics before rewriting.

- Hoisting can make a formerly skipped operation throw. Prove the operation safe on every newly reached path.

## Verification

- Compare optimized and original execution over boundary cases.

- Compare results, exceptions, and effect order on zero-trip loops and inputs at the type limits.
