---
name: indexeddb-migrations
description: "Use when an IndexedDB schema change must preserve existing browser data across app versions and open tabs."
---

# IndexedDB migrations

## Procedure

### When to use

Use when an IndexedDB schema change must preserve existing browser data across app versions and open tabs.

### Steps

1. List supported source versions and seed fixtures using their actual stores, indexes, and records. Apply each required migration in order from the event's old version, including creation from version zero and jumps over releases.

2. Run schema changes and required record transformations in the upgrade transaction. Keep its work self-contained in IndexedDB, abort on transformation failure, and expose the new schema only after a successful open.

3. Close old connections on `versionchange` and ask those clients to reload. Handle the new request's `blocked` event with a recoverable message and let the pending upgrade continue when the last old connection closes.

### Common pitfalls

- Awaiting a network request can leave the upgrade transaction inactive when writes resume. Prepare external inputs before opening the database.

- A full rewrite can hold the exclusive upgrade too long. Where compatible reads are possible, keep the schema change short and move large data work to a resumable, bounded backfill.

## Verification

- Upgrade from each supported fixture, including a skipped version, and verify record values, index results, and a second open. Force a migration failure and check that the previous schema and data remain intact.

- Hold an old tab's connection open to trigger `blocked`. Assert that the new tab reports the wait, then close the old connection and verify that the pending open completes and uses the new schema. [MDN guide to IndexedDB](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Using_IndexedDB)
