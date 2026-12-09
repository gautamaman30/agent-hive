---
name: visitor-pattern
description: "Use when many operations traverse a relatively stable set of node variants."
---

# Visitor pattern

## Procedure

### When to use

Use when many operations traverse a relatively stable set of node variants.

### Steps

1. List node variants and decide which component owns traversal order and child recursion.

2. Give each variant a dispatch path to a typed operation and implement one complete visitor.

3. Keep per-traversal state local and define results for empty children and unknown versions.

### Common pitfalls

- Recursing in both nodes and visitors doubles visits. Assign recursion to one layer.

- A silent default handler hides new variants. Require exhaustive handling or a documented unknown-node error.

## Verification

- Visit a mixed tree and assert the exact sequence and count of visited variants.

- Introduce a temporary variant and check the compiler or a completeness test identifies missing handlers.
