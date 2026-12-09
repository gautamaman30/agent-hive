---
name: progressive-delivery
description: "Use when gradually exposing a change limits impact and comparable telemetry can guide promotion."
---

# Progressive delivery

## Procedure

### When to use

Use when gradually exposing a change limits impact and comparable telemetry can guide promotion.

### Steps

1. Select rollout units, traffic percentages, and dwell times that produce enough signals. Record healthy baseline and allowed error, latency, and business bounds.

2. Deploy with old and new versions compatible during overlap. Automate promotion and rollback decisions using measurements from matched cohorts.

3. Prepare rollback for state changes or a tested forward recovery where reversal is unavailable. Keep a bounded pause when telemetry is uncertain.

### Common pitfalls

- Promoting on empty canary windows gives false confidence. Require minimum sample and observation time.

- Overall metrics can hide cohort regressions. Inspect the canary separately and segment by features that materially affect outcomes.

## Verification

- Inject an elevated failure rate in the canary and verify traffic returns to the known healthy version within the expected time.

- Run a healthy canary through promotion and confirm client state and data remain readable throughout mixed versions.
