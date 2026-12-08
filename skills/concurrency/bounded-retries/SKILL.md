---
name: bounded-retries
description: "Use for tasks involving retry, exponential backoff, jitter."
---

# Bounded retries

## Procedure

Classify transient failures, set an elapsed-time budget, and jitter retries around competing workers.

## Verification

Use a fake clock to verify attempt limits, cancellation, and terminal failures.
