---
name: configuration
description: "Use when multiple sources can set the same behavior or old projects lack a new setting."
---

# Configuration

## Procedure

### When to use

Use when multiple sources can set the same behavior or old projects lack a new setting.

### Steps

1. Specify precedence among explicit input, environment, saved settings, and defaults. Validate values at the boundary.

2. Track whether each value was supplied explicitly before resolving precedence.

3. Validate the resolved configuration once and report the offending setting and source without exposing secrets.

### Common pitfalls

- Truthiness fallback discards zero and false. Distinguish absence from a valid disabled value.

- Silently ignoring a misspelled key hides user intent. Diagnose unsupported keys at the correct scope.

## Verification

- Test conflicting settings and a project created with older defaults.

- Set contradictory values at every level and remove the winner one level at a time to check the fallback order.
