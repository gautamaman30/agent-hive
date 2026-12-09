---
name: constraint-solving
description: "Use when selecting assignments under competing hard rules and an optimization target."
---

# Constraint solving

## Procedure

### When to use

Use when selecting assignments under competing hard rules and an optimization target.

### Steps

1. Separate decision variables, feasibility constraints, and objective; bound the search domain.

2. Encode variable domains and constraints with explicit units and legal bounds.

3. Separate feasible solution, certified optimum, unknown, and infeasible outcomes in the caller.

### Common pitfalls

- An arbitrary large constant can exclude valid assignments or weaken search. Derive bounds from the instance.

- A soft preference encoded as mandatory can eliminate every solution. Inspect a minimal conflict or relax preferences separately.

## Verification

- Verify tiny instances against enumeration and distinguish infeasible from timeout.

- Evaluate the returned assignment against the original constraints and compare its objective on a hand-solvable instance.
