---
name: protocol-framing
description: "Use when a byte stream carries multiple variable-length application messages."
---

# Protocol framing

## Procedure

### When to use

Use when a byte stream carries multiple variable-length application messages.

### Steps

1. Define message boundaries independent of transport chunks. Bound incomplete messages and handle end-of-stream explicitly.

2. Choose a bounded length prefix, delimiter with escaping, or fixed-size frame and document encoding.

3. Keep incomplete input between reads and emit all complete frames before waiting for more data.

### Common pitfalls

- A single read may contain half a header. Wait for enough bytes before interpreting its length.

- Trusting an advertised length can allocate unbounded memory. Validate against the protocol maximum before allocation.

## Verification

- Split a frame across chunks and coalesce several frames into one chunk.

- Feed every possible two-chunk split of a valid frame and verify truncated final input returns a framing error.
