---
name: schema-backfills
description: "Use when populating new data for existing records while the application remains online."
---

# Schema backfills

## Procedure

### When to use

Use when populating new data for existing records while the application remains online.

### Steps

1. Define the derivation, stable scan order, batch size, and how concurrent new writes populate the field.

2. Persist progress after each committed batch and guard against stale writes with field versions or conditional updates.

3. Rate limit by measured database pressure and reconcile unprocessed or concurrently changed rows before enforcing constraints.

### Common pitfalls

- Offset scans can skip rows under mutation. Scan a stable key and define how to handle records inserted behind a cursor.

- A completed cursor alone does not prove completeness. Compare domain coverage and sampled computed values independently.

## Verification

- Interrupt after a batch commit and restart from the recorded progress. Confirm equal results and no duplicate effects.

- Write a record during the scan and verify the backfill preserves the newer value and fills all required rows.
