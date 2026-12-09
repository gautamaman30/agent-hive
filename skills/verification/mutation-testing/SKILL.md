---
name: mutation-testing
description: "Use when coverage is high but tests may not detect incorrect business decisions."
---

# Mutation testing

## Procedure

### When to use

Use when coverage is high but tests may not detect incorrect business decisions.

### Steps

1. Select a targeted module and generate small changes to comparisons, returns, and conditional logic.

2. Run relevant tests for each mutation and classify survivors as untested, equivalent, or unreachable.

3. Add a public-behavior assertion distinguishing a meaningful survivor and rerun the mutation.

### Common pitfalls

- Chasing equivalent mutants bloats tests. Demonstrate equivalence or document the limitation.

- A timeout can register as a kill without checking semantics. Inspect the failure reason before crediting coverage.

## Verification

- Show the selected mutant fails a specific assertion and the unmodified implementation passes it.

- Report meaningful surviving mutations with the uncovered behavior, alongside the aggregate score.
