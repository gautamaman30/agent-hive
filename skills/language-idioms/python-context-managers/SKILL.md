---
name: python-context-managers
description: "Use when Python code acquires a resource or temporarily changes state that must be restored even if work fails."
---

# Python context managers

## Procedure

### When to use

Use when Python code acquires a resource or temporarily changes state that must be restored even if work fails.

### Steps

1. Identify the owner of acquisition and release and use the existing context manager for files, locks, or connections when available.

2. For a custom manager, protect teardown in a finally block and preserve the body exception. Use ExitStack for dynamic or partially acquired resources.

3. Keep ownership visible when returning values. Return data or a managed handle whose lifetime the caller can deliberately control.

### Common pitfalls

- Acquisition before registering cleanup can leak earlier resources if the next acquisition fails. Register each cleanup immediately.

- A truthy exit result suppresses the original exception. Make suppression explicit and reserved for a specific handled failure.

## Verification

- Raise inside the managed block and during the second acquisition. Confirm all acquired resources release exactly once and relevant exceptions propagate.

- Check the successful path and repeated calls for descriptor, connection, or state leaks.
