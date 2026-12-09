---
name: duplicate-rule-extraction
description: "Use when multiple code paths implement the same policy and fixes have started landing unevenly."
---

# Duplicate rule extraction

## Procedure

### When to use

Use when multiple code paths implement the same policy and fixes have started landing unevenly.

### Steps

1. Compare input domains, edge behavior, and ownership to determine whether the copies represent one rule.

2. Write examples that capture both deliberate differences and unintended drift.

3. Extract the shared decision into the policy owner and keep caller-specific effects at the call sites.

### Common pitfalls

- Superficially similar syntax can implement independent rules. Check whether both should change for the same reason.

- Flags for every caller recreate the divergence inside a helper. Keep genuine variations explicit at the boundary.

## Verification

- Run shared policy cases through each original public path and compare their expected decisions.

- Change a threshold in one place and verify every intended consumer sees it while unrelated policies retain their values.
