---
name: online-ab-experiments
description: "Use when a randomized online experiment estimates the effect of a product or model change."
---

# Online A/B experiments

## Procedure

### When to use

Use when a randomized online experiment estimates the effect of a product or model change.

### Steps

1. Set the eligible population, randomization unit, allocation, primary metric, guardrails, and stopping rule before launch. Choose the sample size and measurement window around an effect large enough to act on.

2. Assign variants consistently at the randomization unit. Log eligibility, assignment, exposure, and outcomes with stable IDs. Check assignment counts against the planned ratio and compare assignment-to-exposure rates by variant.

3. Estimate the effect and its uncertainty at the randomization unit, retaining assigned units in the primary analysis under the planned observation policy. Resolve unexpected assignment or exposure imbalances before interpreting a lift.

### Common pitfalls

- Repeatedly checking a fixed-horizon test and stopping at the first significant result inflates false positives. Use the planned horizon or a design that supports sequential decisions.

- An exposure filter can remove affected users after randomization. Audit telemetry and behavior by assigned variant before relying on an exposed-only estimate. [Microsoft research on sample ratio mismatch](https://www.microsoft.com/en-us/research/publication/diagnosing-sample-ratio-mismatch-in-online-controlled-experiments-a-taxonomy-and-rules-of-thumb-for-practitioners/)

## Verification

- Run an A/A or seeded test and check stable assignment, expected counts within the planned tolerance, one exposure record per unit where required, and metrics consistent with the fixture.

- Drop exposure events for one variant in a seeded test. Verify the imbalance check identifies the affected variant and prevents a rollout decision until the discrepancy is resolved.
