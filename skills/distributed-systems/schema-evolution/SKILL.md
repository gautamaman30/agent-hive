---
name: schema-evolution
description: "Use for tasks involving rolling upgrade, schema evolution, wire compatibility."
---

# Schema evolution

## Procedure

Sequence additive, migration, and removal steps so mixed versions can coexist.

## Verification

Test old readers with new writers and new readers with old records.
