---
name: command-query-separation
description: "Use when asking for a value silently advances state and callers cannot safely repeat the read."
---

# Command query separation

## Procedure

### When to use

Use when asking for a value silently advances state and callers cannot safely repeat the read.

### Steps

1. Inventory observable reads and mutations, including lazy initialization and consumed iterators.

2. Define a pure observation where repeatable reads make sense and a named command for the mutation.

3. Keep atomic read-modify-write operations together when their returned value is part of the concurrency contract.

### Common pitfalls

- Replacing atomic pop with peek then remove introduces a race. Retain one command returning its own result.

- Moving a write out of a getter can break callers relying on the write. Identify and migrate those callers explicitly.

## Verification

- Read twice without intervening mutation and compare the value and persistent state.

- Run competing commands and verify each observes the result of its own atomic transition.
