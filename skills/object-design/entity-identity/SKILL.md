---
name: entity-identity
description: "Use when a domain object remains the same entity while names, properties, or storage instances change."
---

# Entity identity

## Procedure

### When to use

Use when a domain object remains the same entity while names, properties, or storage instances change.

### Steps

1. Decide the lifetime and scope of identity and specify how unsaved instances are distinguished.

2. Choose a stable identifier and keep mutable descriptive fields outside identity comparisons.

3. Define identity rules across reloads, imports, tenancy boundaries, and merges.

### Common pitfalls

- Equality by display name collapses distinct entities. Compare the scoped identifier instead.

- Switching the hash when a database assigns an ID breaks existing sets. Allocate identity early or delay use as a key.

## Verification

- Rename and reload an entity and confirm references still resolve to the same identity.

- Create equal-looking entities in two tenants and verify a lookup never merges their histories.
