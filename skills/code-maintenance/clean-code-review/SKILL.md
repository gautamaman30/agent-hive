---
name: clean-code-review
description: "Use when behavior is correct but a routine change is risky because intent, effects, or invariants are hard to follow."
---

# Clean code review

## Procedure

### When to use

Use when behavior is correct but a routine change is risky because intent, effects, or invariants are hard to follow.

### Steps

1. Read one representative call path and identify where names, branching, or hidden effects obscure what the caller can rely on.

2. Rename with domain terms, isolate meaningful steps, and make effect and error handling visible. Keep related rules together under their existing owner.

3. Apply small changes using existing entry points and record any behavior change as a separate decision.

### Common pitfalls

- Replacing clear local code with generic helpers can hide intent. Extract only when the concept has a stable name and boundary.

- Large cosmetic diffs can conceal altered behavior. Keep formatting changes local and preserve ordering and failure semantics.

## Verification

- Run the same behavior examples before and after, including an invalid input and an alternate path.

- Ask a reviewer to trace a likely change from its entry point and identify where its rule should be edited.
