---
name: table-driven-tests
description: "Use when related examples share one observable contract and differ mainly in inputs and expected results."
---

# Table-driven tests

## Procedure

### When to use

Use when related examples share one observable contract and differ mainly in inputs and expected results.

### Steps

1. Choose meaningful cases at equivalence-class edges, record clear names, and keep setup local to each case.

2. Run each input through the same public entry point and assert its output, error, or effect.

3. Use separate fixtures or isolated setup for stateful cases and preserve independently reported failures.

### Common pitfalls

- Deriving expected values from the implementation repeats the same mistakes. Use explicit expectations or an independent reference.

- Overly general fixtures obscure what a case proves. Separate examples that require different behaviors or assertions.

## Verification

- Break a selected boundary condition in a disposable build and confirm the related case fails with its name and actual result.

- Reorder the cases and confirm they still pass without depending on accumulated state.
