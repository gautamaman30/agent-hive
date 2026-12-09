---
name: incremental-rendering
description: "Use when refreshing a live list would otherwise rebuild controls users are interacting with."
---

# Incremental rendering

## Procedure

### When to use

Use when refreshing a live list would otherwise rebuild controls users are interacting with.

### Steps

1. Key displayed items by identity and update only changed content. Preserve active selection, focus, and disclosure state.

2. Choose stable keys from records and map existing view nodes to their keys before reconciling.

3. Update fields in place, move retained nodes, and release listeners on removed records.

### Common pitfalls

- Array indices shift under insertion. Key expansion and selection by persistent record ID.

- Replacing an ancestor can discard focus even with keyed children. Retain the active subtree when possible.

## Verification

- Refresh a live run while navigating expanded content with the keyboard.

- Insert a row above a focused control and reorder the list. Focus and expanded state should follow the original record.
