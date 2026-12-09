---
name: binary-formats
description: "Use when parsing or emitting versioned records with precise on-wire byte layout."
---

# Binary formats

## Procedure

### When to use

Use when parsing or emitting versioned records with precise on-wire byte layout.

### Steps

1. Define byte order, widths, version tags, and bounds for variable sections before reading or allocating.

2. Write a byte-level example with offsets, byte order, section lengths, and alignment rules.

3. Check remaining length before advancing each cursor and dispatch versions before decoding payload fields.

### Common pitfalls

- Native struct layout can introduce platform padding. Encode fixed-width fields explicitly.

- Offset plus length can wrap. Check length against remaining bytes before addition.

## Verification

- Round-trip golden bytes and reject truncated or out-of-range lengths.

- Decode golden fixtures from an independent encoder and truncate each variable section at its boundary.
