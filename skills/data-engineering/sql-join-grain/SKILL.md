---
name: sql-join-grain
description: "Use when producing a report that combines tables at different levels of detail."
---

# SQL join grain

## Procedure

### When to use

Use when producing a report that combines tables at different levels of detail.

### Steps

1. Write the intended output grain and candidate key for each input. Profile matches per join key and record which side can repeat.

2. Aggregate or deduplicate the many side to the target grain when the business question calls for it. Retain explicitly weighted rows when multiplicity represents real facts.

3. Choose join type and null behavior before moving filters. Reconcile joined counts and monetary totals to independent baselines.

### Common pitfalls

- Adding DISTINCT can hide a grain mismatch without repairing inflated sums. Validate the key and multiplicity directly.

- A predicate on the optional side in WHERE can remove unmatched rows. Apply it where its intended semantics are preserved.

## Verification

- Test an order with multiple payments or tags and confirm it contributes the intended amount exactly once.

- Test unmatched and null-key rows and compare per-key and overall totals with an independently calculated fixture.
