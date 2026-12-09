---
name: reproducible-builds
description: "Use when identical source and declared dependencies should produce byte-identical release artifacts."
---

# Reproducible builds

## Procedure

### When to use

Use when identical source and declared dependencies should produce byte-identical release artifacts.

### Steps

1. Pin inputs and identify timestamps, paths, or ordering that affect the artifact.

2. Record toolchain, dependency lock, locale, file ordering, and timestamp sources.

3. Compare unpacked artifacts and localize the first differing member or metadata field.

### Common pitfalls

- Absolute build paths can leak into debug information. Map source roots consistently.

- Archive creation time can vary despite identical file contents. Normalize metadata where the format permits.

## Verification

- Build twice in distinct directories and compare artifact contents.

- Build with different temporary paths and wall times and compare final digests and unpacked manifests.
