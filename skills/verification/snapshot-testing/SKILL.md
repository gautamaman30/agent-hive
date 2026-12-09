---
name: snapshot-testing
description: "Use when structured output is large and reviewers can judge meaningful differences in a stable representation."
---

# Snapshot testing

## Procedure

### When to use

Use when structured output is large and reviewers can judge meaningful differences in a stable representation.

### Steps

1. Choose a public output and canonicalize only fields whose variation is outside the contract.

2. Keep fixtures small enough for a reviewer to understand each changed field.

3. Regenerate expected output separately from the test run and review the diff alongside the intended change.

### Common pitfalls

- Blind bulk acceptance records regressions. Require an explanation of changed behavior for each affected fixture.

- Sorting can hide ordering bugs. Preserve any order the consumer observes.

## Verification

- Run twice in fresh environments to check stability and deliberately change one meaningful field to confirm detection.

- Compare an actual downstream render or parse against an updated snapshot before accepting it.
