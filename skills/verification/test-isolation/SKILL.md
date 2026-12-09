---
name: test-isolation
description: "Use when a test flakes depending on ordering, parallelism, machine speed, or prior failures."
---

# Test isolation

## Procedure

### When to use

Use when a test flakes depending on ordering, parallelism, machine speed, or prior failures.

### Steps

1. Eliminate shared filesystem, process, clock, and environment state between cases. Restore resources on failure.

2. Capture the failing seed, predecessor tests, and resource names, then bisect the smallest reproducing sequence.

3. Give each test isolated state, control time and random inputs, and await asynchronous teardown.

### Common pitfalls

- Retrying until green erases the evidence. Preserve the first failing order and replay it directly.

- Fixed sleeps can expire before a condition holds. Await a readiness signal with a bounded timeout.

## Verification

- Shuffle order and run cases concurrently and repeatedly.

- Run the former polluting test immediately before the victim and reverse them, comparing results and leftover resources.
