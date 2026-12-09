---
name: disaster-recovery
description: "Use when planning restoration after regional loss, corruption, or unavailable primary storage."
---

# Disaster recovery

## Procedure

### When to use

Use when planning restoration after regional loss, corruption, or unavailable primary storage.

### Steps

1. Define recoverable state, backup consistency, and recovery time and data-loss targets.

2. Map dependencies, credentials, logs, backups, and the latest consistent restore point.

3. Restore into an isolated environment in dependency order and exercise the application against restored state.

### Common pitfalls

- A successful backup job does not prove recoverability. Perform a timed restore with independently accessible keys.

- Restoring only the primary table can leave indexes and downstream offsets inconsistent. Rebuild and reconcile dependent state.

## Verification

- Restore into a separate environment and reconcile records and dependencies.

- Measure time to first usable workflow and compare missing committed records with the recovery-point target.
