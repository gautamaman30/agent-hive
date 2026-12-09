---
name: regression-bisection
description: "Use when a deterministic defect is absent in a known earlier revision and present in a later one."
---

# Regression bisection

## Procedure

### When to use

Use when a deterministic defect is absent in a known earlier revision and present in a later one.

### Steps

1. Confirm both endpoints using the same behavior check and compatible build environments.

2. Classify a midpoint by that check and narrow the known-good and known-bad interval.

3. Mark unbuildable or inconclusive revisions as unknown and report ambiguity if they span the boundary.

### Common pitfalls

- A flaky oracle can send the search into the wrong half. Stabilize the check or use repeated evidence.

- Dependency drift can masquerade as a source regression. Use each revision's intended locked inputs.

## Verification

- Build the candidate revision and its relevant parent and capture the differing behavior.

- Revert or isolate the suspected change in a disposable checkout and rerun the original reproducer.
