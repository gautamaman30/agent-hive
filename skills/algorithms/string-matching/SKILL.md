---
name: string-matching
description: "Use when locating a pattern in text or a stream that may split matching sequences across reads."
---

# String matching

## Procedure

### When to use

Use when locating a pattern in text or a stream that may split matching sequences across reads.

### Steps

1. Specify the unit of comparison and required overlap behavior. Reuse prefix or automaton state across input boundaries.

2. Build the prefix fallback table or trie once and track the current state as units arrive.

3. Emit offsets in the caller's unit. After a match, resume from the longest usable suffix when overlaps count.

### Common pitfalls

- Resetting state at each chunk loses split matches. Carry partial-prefix length into the next read.

- Empty patterns can lead to an endless loop. Define their match positions and advance explicitly.

## Verification

- Exercise repeated prefixes, overlapping matches, and a match split across chunks.

- Compare all emitted offsets against a naive scan for every split of a short repetitive input.
