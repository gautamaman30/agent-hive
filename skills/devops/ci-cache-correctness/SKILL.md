---
name: ci-cache-correctness
description: "Use when continuous integration caches dependencies or build outputs to shorten feedback times."
---

# CI cache correctness

## Procedure

### When to use

Use when continuous integration caches dependencies or build outputs to shorten feedback times.

### Steps

1. Identify the cached outputs and all inputs that determine their correctness. Include lockfile, target platform, toolchain, and relevant configuration in the key.

2. Choose exact keys for derived build output and allow broader restores only for stores that independently validate each entry.

3. Separate read and publish permissions and keep credentials out of cached paths. Record cache hit and restore time with build outcomes.

### Common pitfalls

- A generic fallback can restore obsolete binaries. Rebuild derived output when key inputs differ.

- A high hit rate can conceal expensive transfers. Measure total job duration alongside hit rate.

## Verification

- Compare cold and warm builds on the same inputs, including tests and reproducible outputs where expected.

- Change the lockfile, then the toolchain, and show each invalidates the correct cache before an unchanged run hits it.
