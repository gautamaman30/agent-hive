---
name: structured-decoding
description: "Use for tasks involving json schema, structured output, tool arguments."
---

# Structured decoding

## Procedure

Define an explicit output schema and validate types and required fields before acting. Treat malformed output as recoverable within a bounded retry.

## Verification

Replay missing fields, malformed JSON, and interrupted generation.
