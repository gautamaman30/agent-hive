---
name: optimistic-concurrency
description: "Use when concurrent editors may overwrite changes made since their last read."
---

# Optimistic concurrency

## Procedure

### When to use

Use when concurrent editors may overwrite changes made since their last read.

### Steps

1. Attach a version to every write and condition replacement on the observed version. Define conflict handling for callers.

2. Return the observed revision with the value and require it on mutation.

3. Compare and advance the revision in the same storage operation and return a conflict on mismatch.

### Common pitfalls

- Checking before a separate unconditional write leaves a race. Use a conditional update at commit.

- Blindly resubmitting stale data after conflict loses edits. Re-read and reapply only the intended change.

## Verification

- Race two writers from one version and verify only one update commits.

- Fetch the winning value after two simultaneous edits and confirm the rejected writer can retry against its new revision.
