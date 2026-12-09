---
name: reactive-state
description: "Use when asynchronous UI requests can complete after the selected item or query changes."
---

# Reactive state

## Procedure

### When to use

Use when asynchronous UI requests can complete after the selected item or query changes.

### Steps

1. Assign each request a version and prevent older responses from replacing newer selections. Model loading, empty, and error states.

2. Tie loading, error, and data to the same request generation and selected identity.

3. Commit success or failure only while that generation is current, and invalidate pending work on removal.

### Common pitfalls

- Clearing a shared loading flag in an old finally block hides a newer request. Guard cleanup by generation too.

- Cancellation can arrive after completion. Check identity at state commit even when abort is supported.

## Verification

- Delay responses out of order and rapidly switch selections.

- Resolve A after B and reject A in a second trial. B's data and status should survive both outcomes.
