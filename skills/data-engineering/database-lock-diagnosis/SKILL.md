---
name: database-lock-diagnosis
description: "Use when stalled database statements may be waiting behind a transaction, migration, or another lock holder."
---

# Database lock diagnosis

## Procedure

### When to use

Use when stalled database statements may be waiting behind a transaction, migration, or another lock holder.

### Steps

1. Capture wait type, session and transaction age, application identity, and sanitized statement context during the incident. Check that observed waits involve locks before attributing slow statements to contention.

2. Resolve each waiting session to its blockers using engine-provided diagnostics, then trace to the head of the chain. In PostgreSQL, correlate `pg_stat_activity` with `pg_blocking_pids` and inspect `pg_locks` for lock details. [PostgreSQL lock monitoring](https://www.postgresql.org/docs/current/view-pg-locks.html)

3. Coordinate a commit or rollback with the transaction owner when safe. Fix the source using shorter transactions, consistent lock order, or bounded lock waits as appropriate. Verify whether retries are safe before enabling them.

### Common pitfalls

- The most visible slow statement may be downstream of an idle transaction or a queued schema change. Inspect blocker chains before choosing a session to intervene on.

- Cancelling one statement can leave its transaction open and its locks held. Confirm transaction cleanup and check that the blocked sessions progress.

## Verification

- In a disposable database, hold a conflicting lock in one session and issue a waiting statement in another. Identify the expected blocker, release it, and observe the waiting statement proceed.

- Recreate the contention after the fix. Confirm the wait stays within its budget and check transaction outcome, data invariants, and retry count.
