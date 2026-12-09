---
name: prompt-evaluation
description: "Use when changing instructions or model settings may improve one task family at another's expense."
---

# Prompt evaluation

## Procedure

### When to use

Use when changing instructions or model settings may improve one task family at another's expense.

### Steps

1. Version prompts, evaluation examples, scoring rubrics, and model settings. Calibrate automated judgments against human labels.

2. Define the unit of evaluation, acceptance rubric, blind comparison method, and data split before iteration.

3. Score baseline and candidate on the same examples and inspect paired disagreements by task family.

### Common pitfalls

- Tuning on held-out examples leaks the evaluation. Keep a separate development set and record its provenance.

- A judge can prefer verbosity or position. Swap answer order and audit disagreements against human labels.

## Verification

- Hold out task families and report regressions by slice as well as average score.

- Rerun a sample across seeds and report the paired change with uncertainty and the worst affected slice.
