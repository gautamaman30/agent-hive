---
name: api-contracts
description: "Use when adding or changing a public operation consumed independently of its implementation."
---

# Api contracts

## Procedure

### When to use

Use when adding or changing a public operation consumed independently of its implementation.

### Steps

1. Specify caller-visible inputs, success, error, and cancellation behavior before changing the interface.

2. List accepted inputs and distinguish missing, empty, and invalid values with examples.

3. Specify response fields, status, and effects for success, failure, timeout, and cancellation.

### Common pitfalls

- Treating every failure as retryable can repeat a committed action. Document how callers discover its outcome.

- An example can accidentally promise internal fields. Assert only fields and ordering consumers may rely upon.

## Verification

- Exercise the documented examples through the normal public entry point.

- Call the API with an omitted field and an explicitly empty value and compare each response with its contract.
