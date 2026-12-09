---
name: structured-decoding
description: "Use when model output must populate typed fields or control a downstream action."
---

# Structured decoding

## Procedure

### When to use

Use when model output must populate typed fields or control a downstream action.

### Steps

1. Define an explicit output schema and validate types and required fields before acting. Treat malformed output as recoverable within a bounded retry.

2. Define allowed variants, bounds, and required properties, including how refusal and incomplete output surface.

3. Parse the complete response and apply semantic checks such as valid references before dispatch.

### Common pitfalls

- Valid JSON can still request an unknown action. Validate the action against the application's allowed set.

- Acting on partial streamed fields can commit a malformed request. Buffer until a complete validated object exists.

## Verification

- Replay missing fields, malformed JSON, and interrupted generation.

- Feed a schema-valid but impossible value and assert a useful rejection with zero downstream calls.
