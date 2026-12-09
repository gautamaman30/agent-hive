---
name: chain-of-responsibility
description: "Use when ordered handlers may consume a request, transform it, or pass it onward."
---

# Chain of responsibility

## Procedure

### When to use

Use when ordered handlers may consume a request, transform it, or pass it onward.

### Steps

1. Define each handler's continuation contract and how short-circuit responses and errors propagate.

2. Assemble handlers in a visible order with a terminal handler for unmatched requests.

3. Scope cleanup around downstream processing so it runs on success, rejection, or exception.

### Common pitfalls

- Invoking the continuation twice repeats downstream effects. Enforce at-most-once advancement per handler.

- Placing a guard after a side effect makes rejection too late. Test ordering with a recording endpoint.

## Verification

- Check the exact handler trace for normal completion, an early response, and a thrown downstream error.

- Verify unmatched requests reach the terminal handler once and every entered cleanup runs.
