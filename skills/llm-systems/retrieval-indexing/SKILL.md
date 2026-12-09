---
name: retrieval-indexing
description: "Use when building or refreshing a corpus used to supply evidence to a model."
---

# Retrieval indexing

## Procedure

### When to use

Use when building or refreshing a corpus used to supply evidence to a model.

### Steps

1. Choose chunk boundaries, metadata, versioning, and update semantics around the retrieval task.

2. Split on meaningful document boundaries, keeping stable source, revision, and access metadata on each chunk.

3. Version the embedding configuration and publish a complete new index before switching readers.

### Common pitfalls

- Overlapping chunks can dominate recall with duplicates. Group results by passage or source in evaluation.

- Appending revisions leaves stale evidence searchable. Replace superseded chunks and process tombstones.

## Verification

- Measure recall at k on held-out queries and verify deleted material disappears.

- Change and delete a source, rebuild incrementally, and inspect returned passage IDs and revisions for affected queries.
