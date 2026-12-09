---
name: entity-resolution
description: "Use when records lack one reliable shared ID and incorrect merges have downstream costs."
---

# Entity resolution

## Procedure

### When to use

Use when records lack one reliable shared ID and incorrect merges have downstream costs.

### Steps

1. Separate candidate generation from scoring; define how uncertain matches and conflicting identities are handled.

2. Normalize comparable fields while retaining originals and block on keys that preserve candidate recall.

3. Score candidate pairs and define thresholds for merge, separation, and human review.

### Common pitfalls

- Transitive pair matches can join conflicting identities. Check cluster constraints before merging groups.

- Scoring only known candidates hides blocking misses. Audit labeled pairs before and after candidate generation.

## Verification

- Measure false merges and missed matches on independently labeled pairs.

- Review errors separately for shared addresses, name changes, and records missing a strong identifier.
