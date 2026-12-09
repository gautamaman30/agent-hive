---
name: restore-drills
description: "Use when backups exist and a team needs evidence that data and service behavior can be recovered within stated objectives."
---

# Restore drills

## Procedure

### When to use

Use when backups exist and a team needs evidence that data and service behavior can be recovered within stated objectives.

### Steps

1. Choose a recovery timestamp, backup set, isolated restore destination, and required dependencies including keys and schema versions.

2. Restore the snapshot and replay incremental data to the target time. Record the latest recovered transaction and duration of each phase.

3. Validate counts and domain invariants, then run service checks against restored state before considering any traffic move.

### Common pitfalls

- A successful backup job does not establish restore access to keys or indexes. Exercise dependencies routinely using recovery credentials.

- Using production destinations risks accidental overwrite. Preconfigure the drill environment and check restore targets before execution.

## Verification

- Recover to just before a seeded bad change and confirm preceding valid changes exist. Compare actual recovery time and data loss with objectives.

- Repeat with an unavailable incremental artifact and confirm the runbook identifies the latest recoverable point and a clear blocker.
