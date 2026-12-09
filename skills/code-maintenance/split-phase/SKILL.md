---
name: split-phase
description: "Use when one loop interprets raw input and performs actions before the whole request is understood."
---

# Split phase

## Procedure

### When to use

Use when one loop interprets raw input and performs actions before the whole request is understood.

### Steps

1. Mark which operations validate or normalize and which commit externally visible effects.

2. Define an intermediate representation carrying all data the execution phase needs.

3. Preserve any documented streaming or partial-success behavior when choosing phase boundaries.

### Common pitfalls

- Buffering an unbounded stream can exhaust memory. Split at a bounded record or transaction boundary.

- Re-reading mutable state in phase two can invalidate validation. Carry a revision or recheck at commit.

## Verification

- Put invalid input at the end of a batch and verify the declared all-or-partial effect policy.

- Inspect execution of a valid request to confirm normalized values and action order match the original.
