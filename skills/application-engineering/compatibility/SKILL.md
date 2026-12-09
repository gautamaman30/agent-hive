---
name: compatibility
description: "Use when updating an interface or file format used by installations at different versions."
---

# Compatibility

## Procedure

### When to use

Use when updating an interface or file format used by installations at different versions.

### Steps

1. Identify persisted formats and older entry points. Supply defaults for absent fields and preserve caller-visible semantics.

2. Enumerate supported producer and consumer versions and preserve fixtures captured from them.

3. Adapt legacy values at the read boundary and define what happens to unknown fields on rewrite.

### Common pitfalls

- Inventing new defaults on every read can change old behavior. Derive defaults from historical semantics.

- A current serializer cannot stand in for an old producer. Keep original serialized samples.

## Verification

- Load a pre-change fixture and run it through the current entry point.

- Round-trip a supported legacy fixture through a real write and compare the behavior visible on the next read.
