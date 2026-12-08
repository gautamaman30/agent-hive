---
name: protocol-framing
description: "Use for tasks involving protocol framing, jsonl, stdio protocol."
---

# Protocol framing

## Procedure

Define message boundaries independent of transport chunks. Bound incomplete messages and handle end-of-stream explicitly.

## Verification

Split a frame across chunks and coalesce several frames into one chunk.
