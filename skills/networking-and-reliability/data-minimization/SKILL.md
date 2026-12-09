---
name: data-minimization
description: "Use when requests, logs, traces, or retained files might collect more personal or secret data than needed."
---

# Data minimization

## Procedure

### When to use

Use when requests, logs, traces, or retained files might collect more personal or secret data than needed.

### Steps

1. Enumerate data fields required for each operation and exclude sensitive content from logs and diagnostics.

2. Map each collected field to its use, retention period, and permitted readers.

3. Project an allowlist before logging and test serialization of nested errors and tool results.

### Common pitfalls

- Redacting the happy path leaves exceptions exposed. Apply the same projection at diagnostic boundaries.

- Hashing a low-entropy identifier can leave it guessable. Omit it or use scoped opaque correlation IDs.

## Verification

- Inspect representative error responses, trace records, and retained artifacts.

- Send a unique synthetic marker through success and failure paths and search retained artifacts for unintended copies.
