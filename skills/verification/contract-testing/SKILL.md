---
name: contract-testing
description: "Use when independently released providers and consumers must agree on wire behavior."
---

# Contract testing

## Procedure

### When to use

Use when independently released providers and consumers must agree on wire behavior.

### Steps

1. Capture required fields, semantics, and error cases as consumer-visible examples.

2. Capture real consumer requests with minimal examples for success, omission, and supported failures.

3. Run the provider's actual serializer and handler against expectations used by the consumer.

### Common pitfalls

- Asserting every response field freezes additive evolution. Require only consumed fields and promised semantics.

- A mock written from the same mistaken assumption can pass both sides. Replay examples against a real provider build.

## Verification

- Run the same contracts against old and new implementations.

- Remove a required field and confirm the contract fails, then add an optional field and confirm compatible consumers still pass.
