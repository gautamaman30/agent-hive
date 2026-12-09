---
name: bounded-retries
description: "Use when a transient dependency failure can be retried within a caller's deadline."
---

# Bounded retries

## Procedure

### When to use

Use when a transient dependency failure can be retried within a caller's deadline.

### Steps

1. Classify transient failures, set an elapsed-time budget, and jitter retries around competing workers.

2. Assign one layer ownership of retries and classify ambiguous outcomes by effect safety.

3. Use capped exponential delay with jitter and clamp both sleep and next attempt to remaining time.

### Common pitfalls

- Independent retries at multiple layers multiply demand. Share an attempt budget or retry at one boundary.

- Retrying a rejected input burns the deadline. Return permanent failures immediately with their cause.

## Verification

- Use a fake clock to verify attempt limits, cancellation, and terminal failures.

- Count downstream calls under permanent errors, transient recovery, and a deadline that expires during backoff.
