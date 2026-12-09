---
name: binary-search
description: "Use when sorted values or a feasibility test divide candidate answers at one threshold."
---

# Binary search

## Procedure

### When to use

Use when sorted values or a feasibility test divide candidate answers at one threshold.

### Steps

1. Define a monotone predicate and keep one true and one false boundary throughout the search.

2. Write down the meaning of both endpoints, including the sentinel for no solution.

3. Compute a midpoint without overflowing the index type and move an endpoint strictly closer after every probe.

### Common pitfalls

- Duplicate keys can yield an arbitrary hit. Search for the first true index when callers need a lower bound.

- A predicate that changes back to false breaks the partition. Inspect the domain before using logarithmic search.

## Verification

- Exercise empty ranges, equal endpoints, and a threshold at either extreme.

- Compare every answer on a short sorted array with a linear scan, including a key above its maximum.
