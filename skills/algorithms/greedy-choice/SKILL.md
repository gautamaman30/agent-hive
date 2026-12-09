---
name: greedy-choice
description: "Use when a locally optimal choice appears sufficient for a global scheduling or selection problem."
---

# Greedy choice

## Procedure

### When to use

Use when a locally optimal choice appears sufficient for a global scheduling or selection problem.

### Steps

1. State the exchange argument behind each local decision and identify assumptions that break it.

2. Define feasibility after each choice and what prefix of an optimal solution can be fixed.

3. Transform an optimal solution to include the greedy first choice without reducing its objective, then repeat on the remainder.

### Common pitfalls

- An ordering that works for unweighted intervals can lose total weight. Revisit the proof after changing the objective.

- Ties may change feasibility. Prove either tie choice works or include the necessary secondary order.

## Verification

- Search small inputs exhaustively for a counterexample to the ordering rule.

- Retain the smallest failing instance for a tempting alternative such as choosing the earliest starting interval.
