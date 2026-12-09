---
name: schema-evolution
description: "Use when independent producers and consumers exchange versioned messages during rolling upgrades."
---

# Schema evolution

## Procedure

### When to use

Use when independent producers and consumers exchange versioned messages during rolling upgrades.

### Steps

1. Sequence additive, migration, and removal steps so mixed versions can coexist.

2. Classify changes by reader and writer compatibility and assign defaults for new optional fields.

3. Deploy tolerant readers before emitting new variants and measure old consumer usage before retiring fields.

### Common pitfalls

- Reusing a retired field tag can reinterpret old bytes. Reserve removed identifiers permanently.

- Making an enum exhaustive can break on a future value. Define an unknown-value path for old readers.

## Verification

- Test old readers with new writers and new readers with old records.

- Read a stored old message, relay a new message through an old intermediary, and inspect preserved fields.
