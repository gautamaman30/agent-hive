---
name: exception-boundaries
description: "Use when a call chain catches the same failure repeatedly or leaks infrastructure errors into product behavior."
---

# Exception boundaries

## Procedure

### When to use

Use when a call chain catches the same failure repeatedly or leaks infrastructure errors into product behavior.

### Steps

1. Identify which layer has enough context to retry, translate, recover, or report each category of failure.

2. Catch only at boundaries that take one of those actions. Preserve the underlying cause and stable categories for diagnostics as appropriate.

3. Ensure cleanup happens regardless of outcome and choose one owner for logging actionable failures.

### Common pitfalls

- Catching broad errors can turn programming faults into misleading empty results. Handle expected cases explicitly.

- Logging at every layer obscures incidence. Attach context as errors propagate and emit one useful record at the owning boundary.

## Verification

- Inject a dependency error and verify the agreed public status, preserved diagnosis, and released resources.

- Inject an unexpected failure and confirm it follows the intended escalation path without being reported as success.
