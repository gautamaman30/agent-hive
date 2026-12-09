---
name: domain-naming
description: "Use when readers must inspect implementation to distinguish similar names or understand units and effects."
---

# Domain naming

## Procedure

### When to use

Use when readers must inspect implementation to distinguish similar names or understand units and effects.

### Steps

1. Find definitions, callers, serialized names, and user-facing vocabulary before renaming.

2. Choose names that distinguish domain role, unit, and effect where those differences change usage.

3. Apply a symbol-aware rename internally and provide a compatibility path for externally consumed names.

### Common pitfalls

- Renaming persisted keys can break old data. Keep the wire mapping explicit during an internal rename.

- A synonym used only in code creates translation overhead. Match the term used in the domain contract.

## Verification

- Compile all callers and search docs, reflective lookups, and configuration for the former name.

- Load a pre-rename record and verify its serialized public fields remain compatible.
