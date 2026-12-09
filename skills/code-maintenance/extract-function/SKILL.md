---
name: extract-function
description: "Use when a coherent decision or calculation is buried in a larger procedure."
---

# Extract function

## Procedure

### When to use

Use when a coherent decision or calculation is buried in a larger procedure.

### Steps

1. Identify a contiguous block with one observable purpose and mark its inputs, outputs, and effects.

2. Pass required inputs explicitly and return the result instead of capturing distant mutable locals.

3. Replace the block at the same execution point and keep surrounding exception and cleanup scopes intact.

### Common pitfalls

- Moving evaluation across a guard can trigger effects earlier. Preserve conditional execution and call count.

- Many unrelated outputs indicate a poor boundary. Narrow extraction to the decision that belongs together.

## Verification

- Compare returned values and effect order on both sides of the original guard.

- Force a failure inside the extracted work and inspect the original error and cleanup behavior.
