---
name: browser-storage-eviction
description: "Use when a web application must recover from browser quota errors or the loss of locally stored data."
---

# Browser storage eviction

## Procedure

### When to use

Use when a web application must recover from browser quota errors or the loss of locally stored data.

### Steps

1. Inventory data by origin and backing store. Identify which entries can be rebuilt, which authoritative records can be fetched again, and which unsynced edits need a sync or export path.

2. Treat storage estimates as hints and handle write and transaction failures. On quota exhaustion, reclaim regenerable entries and retry within a fixed budget. Surface an unsaved state and preserve the draft in memory if the write still fails.

3. Handle missing stores and cache entries at startup and during use. Recreate metadata and rehydrate available records, present an explicit offline state when recovery needs a connection, and request persistent storage where appropriate.

### Common pitfalls

- A marker in a second store may disappear with the data. Make startup recover without assuming an origin-local marker can distinguish a new installation from eviction.

- A granted persistence request is still subject to user-initiated deletion. Keep important data recoverable outside the origin when the product permits it.

## Verification

- Inject a quota error after saving a draft and assert the prior saved version survives, cleanup removes only regenerable entries, and an exhausted retry leaves the visible draft marked unsaved.

- With the app shell loaded, clear the origin's storage and exercise recovery offline. Check that the app offers a usable recovery state and restores synced records after reconnecting. Repeat with a fresh online launch to check initialization. [MDN on storage quotas and eviction](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)
