---
name: model-error-slicing
description: "Use when aggregate model quality can conceal failures on meaningful cohorts or input types."
---

# Model error slicing

## Procedure

### When to use

Use when aggregate model quality can conceal failures on meaningful cohorts or input types.

### Steps

1. Define slices before comparing candidate and baseline, tied to the actual task and supported inputs. Report sample size and outcome prevalence per slice.

2. Evaluate both models on the same examples and use paired differences where possible. Inspect representative failures with a fixed labeling guide.

3. Set scope-appropriate thresholds and identify low-volume slices that need more evidence. Preserve selected examples in a recurring evaluation set.

### Common pitfalls

- Searching many arbitrary slices creates misleading extremes. Separate exploratory findings from prespecified acceptance checks.

- A low count can make a large effect unstable. Report uncertainty and retain example evidence while collecting more cases.

## Verification

- Seed a regression in one supported input category and verify the slice check detects it even when the aggregate stays stable.

- Repeat with a known small slice and show the report distinguishes insufficient evidence from a passing acceptance threshold.
