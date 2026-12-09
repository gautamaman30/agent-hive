---
name: release-engineering
description: "Use when preparing a version for distribution and deciding whether consumers can upgrade safely."
---

# Release engineering

## Procedure

### When to use

Use when preparing a version for distribution and deciding whether consumers can upgrade safely.

### Steps

1. Identify public compatibility changes and package the exact artifacts used in validation.

2. List supported upgrade paths and match the version increment and release notes to public behavior changes.

3. Build the candidate once and record its identity through staging, validation, and promotion.

### Common pitfalls

- Rebuilding after sign-off can change dependencies. Promote the already validated artifact by digest.

- A fresh install misses migration faults. Start one check with data written by the previous release.

## Verification

- Install the proposed release and test an upgrade from the previous supported version.

- Compare the staged and delivered digests and run a representative command against the upgraded data.
