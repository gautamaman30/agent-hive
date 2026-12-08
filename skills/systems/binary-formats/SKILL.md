---
name: binary-formats
description: "Use for tasks involving endianness, binary format, length prefix."
---

# Binary formats

## Procedure

Define byte order, widths, version tags, and bounds for variable sections before reading or allocating.

## Verification

Round-trip golden bytes and reject truncated or out-of-range lengths.
