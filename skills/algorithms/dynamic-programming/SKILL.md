---
name: dynamic-programming
description: "Use when smaller overlapping subproblems determine the optimum or count for a larger input."
---

# Dynamic programming

## Procedure

### When to use

Use when smaller overlapping subproblems determine the optimum or count for a larger input.

### Steps

1. Define state, base cases, transition cost, and evaluation order. Count reachable states before allocating the table.

2. Choose a state key containing everything future transitions need, then express each transition using smaller states.

3. Fill in dependency order. Retain predecessor choices if callers need a witness as well as the value.

### Common pitfalls

- Caching solely by position merges different remaining budgets. Include the budget when it changes feasibility.

- A rolled table can read a value from the current iteration too soon. Choose traversal direction from the recurrence.

## Verification

- Compare results against exhaustive enumeration on small inputs.

- Reconstruct one optimal solution and sum its costs independently, including an instance with no feasible solution.
