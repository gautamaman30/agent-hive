---
name: mobile-offline-sync
description: "Use when users can create or edit records without a network connection and later synchronize them."
---

# Mobile offline sync

## Procedure

### When to use

Use when users can create or edit records without a network connection and later synchronize them.

### Steps

1. Store edits and pending operation IDs together in a local transaction. Surface pending and failed states distinctly from synchronized data.

2. When online, submit queued operations using stable IDs and expected record versions. Acknowledge locally after the server confirms the durable outcome.

3. Choose conflict behavior by field or record, and preserve both values when user resolution is needed. Limit retries and checkpoint progress.

### Common pitfalls

- Network availability does not imply service reachability. Expect disconnects and uncertain responses during every synchronization phase.

- Last writer wins can overwrite meaningful edits on another device. Apply it only where the product contract permits data loss.

## Verification

- Edit the same note on two simulated devices offline, reconnect, and verify the chosen conflict policy and status indicators.

- Terminate the app after the server accepts a write and before local acknowledgement. Restart and verify the edit is applied only once.
