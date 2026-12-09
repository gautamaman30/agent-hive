---
name: data-quality
description: "Use when a feed remains syntactically valid while its values or business meaning can degrade."
---

# Data quality

## Procedure

### When to use

Use when a feed remains syntactically valid while its values or business meaning can degrade.

### Steps

1. Define per-field validity, cross-field constraints, and acceptable distribution shifts with named owners.

2. Profile representative partitions and define expected units, uniqueness, nullability, and relationships.

3. Attach checks to ingestion or publication, retain offending row references, and identify who can resolve them.

### Common pitfalls

- A global average hides a broken partition. Compare distributions within relevant sources and dates.

- Rejecting an entire feed for one optional field can interrupt service. Set the response by impact.

## Verification

- Inject bad records and distinguish rejection, quarantine, and measured degradation.

- Feed duplicate keys, impossible dates, and a legitimate seasonal shift and inspect disposition and owner notification.
