---
name: unicode-processing
description: "Use when slicing, searching, displaying, or comparing text across scripts."
---

# Unicode processing

## Procedure

### When to use

Use when slicing, searching, displaying, or comparing text across scripts.

### Steps

1. Choose code points, bytes, or grapheme clusters for each operation. Define the normalization boundary.

2. Identify which interfaces expose byte offsets and which operate on user-perceived characters.

3. Normalize at a defined comparison boundary while preserving original text and offset mappings where needed.

### Common pitfalls

- Indexing encoded bytes can split a character. Decode safely before applying character operations.

- Case folding can change length. Compute offsets in the original representation when returning highlights.

## Verification

- Test combining marks, emoji sequences, and locale-sensitive comparison.

- Select and delete a family emoji as one grapheme and compare canonically equivalent spellings under the specified policy.
