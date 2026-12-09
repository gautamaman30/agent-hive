---
name: differential-testing
description: "Use when an independently implemented reference exists for the same externally defined behavior."
---

# Differential testing

## Procedure

### When to use

Use when an independently implemented reference exists for the same externally defined behavior.

### Steps

1. Run the same normalized input through an independent reference and the candidate under identical semantics.

2. Align input parsing, defaults, ordering, and numerical tolerances before comparing results.

3. Generate a shared corpus, record both outputs, and reduce disagreements while retaining their cause.

### Common pitfalls

- Two implementations using the same underlying library can share defects. Check reference independence.

- Sorting all outputs hides ordering regressions. Normalize only differences the contract permits.

## Verification

- Investigate disagreements including undefined behavior and tolerance choices.

- Retain a minimized disagreement and confirm an adjudicated reference or specification selects the expected behavior.
