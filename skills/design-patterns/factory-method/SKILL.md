---
name: factory-method
description: "Use when object creation depends on configuration and callers should receive a stable product interface."
---

# Factory method

## Procedure

### When to use

Use when object creation depends on configuration and callers should receive a stable product interface.

### Steps

1. Enumerate supported product types and validate the discriminator before allocating resources.

2. Centralize construction, dependencies, and initialization errors behind a factory returning the product contract.

3. Give ownership of the finished product and its disposal to a documented caller or scope.

### Common pitfalls

- A permissive fallback can hide a configuration typo. Reject unknown products with supported choices.

- Half-created products may leak resources. Release intermediate allocations if creation fails.

## Verification

- Construct each supported product and run the shared product contract.

- Force a late initialization failure and verify acquired handles return to baseline.
