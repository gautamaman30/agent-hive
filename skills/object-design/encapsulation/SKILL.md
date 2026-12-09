---
name: encapsulation
description: "Use when external callers directly edit fields or collections that must satisfy a shared invariant."
---

# Encapsulation

## Procedure

### When to use

Use when external callers directly edit fields or collections that must satisfy a shared invariant.

### Steps

1. Find each writer and describe the valid state transitions it intends to perform.

2. Replace exposed mutations with named operations that validate the whole transition before committing.

3. Return immutable views or copies where external references could change owned state afterward.

### Common pitfalls

- Public setters can still permit invalid intermediate states. Offer an operation accepting all required values together.

- A shallow copy still exposes mutable children. Choose ownership or copying at every mutable boundary.

## Verification

- Attempt an invalid transition and verify previously valid state remains readable and unchanged.

- Mutate a collection returned to a caller and check that stored state cannot be altered through that alias.
