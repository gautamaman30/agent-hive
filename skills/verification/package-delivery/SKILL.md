---
name: package-delivery
description: "Use when a local checkout works but consumers install a tarball, wheel, or other limited artifact."
---

# Package delivery

## Procedure

### When to use

Use when a local checkout works but consumers install a tarball, wheel, or other limited artifact.

### Steps

1. Inspect the packed manifest, assets, bin permissions, and runtime dependencies.

2. List every runtime entry point and asset it resolves relative to its installed location.

3. Pack the release candidate and test installation in a consumer outside the source tree.

### Common pitfalls

- Workspace resolution can supply undeclared modules. Exercise a clean install with production dependencies only.

- A source executable bit can be lost during packaging. Invoke the installed command through the consumer's normal path.

## Verification

- Install the tarball in a clean consumer and exercise each public entry point.

- Inspect the archive's file list and run both an exported API and the installed CLI from another directory.
