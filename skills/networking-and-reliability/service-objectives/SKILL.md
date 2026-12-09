---
name: service-objectives
description: "Use when a team needs a quantitative reliability promise and an actionable alert."
---

# Service objectives

## Procedure

### When to use

Use when a team needs a quantitative reliability promise and an actionable alert.

### Steps

1. Define a user-visible success indicator, measurement window, and treatment of partial failures.

2. Define the eligible event denominator, good-event test, observation window, and data source.

3. Calculate error budget and monitor fast and slow consumption over representative traffic windows.

### Common pitfalls

- A mean hides tail failures. Measure the fraction of requests that meet the latency threshold.

- Excluding timed-out requests inflates success. Count outcomes at the boundary the caller experiences.

## Verification

- Recompute the indicator from request samples and compare burn during an incident.

- Recompute one incident window from raw events and compare good counts, eligibility, and budget consumed.
