---
name: fair-scheduling
description: "Use when large jobs or high-priority arrivals repeatedly delay other ready work."
---

# Fair scheduling

## Procedure

### When to use

Use when large jobs or high-priority arrivals repeatedly delay other ready work.

### Steps

1. Define service shares and aging for low-priority jobs. Bound the interval a ready task may wait.

2. Choose a fairness unit such as tenant or service class and measure actual work per dispatch.

3. Allocate shares with weighted service or aging and bound the size of an indivisible execution slice.

### Common pitfalls

- Counting jobs treats a long job as equal to a short one. Charge estimated or observed service time.

- Aging only on enqueue never promotes waiting jobs. Recalculate eligibility as time advances.

## Verification

- Keep adding high-priority work and measure progress for existing low-priority jobs.

- Simulate a continuously busy tenant beside a sparse tenant and compare wait times with the declared bound.
