---
name: go-error-wrapping
description: "Use when a Go function adds context to an error while callers need to classify the cause."
---

# Go error wrapping

## Procedure

### When to use

Use when a Go function adds context to an error while callers need to classify the cause.

### Steps

1. Identify the errors and types that form part of the function's public contract.

2. Wrap a cause when callers may use it to decide what to do, and add context about the failed operation.

3. Match stable sentinel or typed errors using errors.Is or errors.As and map private dependency failures at the boundary.

### Common pitfalls

- Using string comparison makes behavior fragile across wording changes. Assert semantics independently from message context.

- Wrapping every dependency error exposes an accidental contract. Preserve only the underlying categories callers are allowed to rely on.

## Verification

- Inject a wrapped sentinel and a typed error, then check both classification and useful operation context.

- Change the wrapped message and confirm existing callers still make the same decision.
