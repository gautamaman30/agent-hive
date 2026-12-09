---
name: rust-borrowed-apis
description: "Use when designing a Rust function that consumes, retains, or briefly inspects caller-owned data."
---

# Rust borrowed APIs

## Procedure

### When to use

Use when designing a Rust function that consumes, retains, or briefly inspects caller-owned data.

### Steps

1. Choose borrowed inputs for temporary inspection and owned inputs when the callee must retain or transfer the value.

2. Tie returned views to the input they borrow from, and allocate only when the returned value must outlive it.

3. Use standard slice and string references where their input scope is sufficient. Consider a borrow-or-own return for genuine dual cases.

### Common pitfalls

- Cloning before every call can hide needless allocation. Follow the value through its actual lifetime first.

- A return reference cannot borrow an internal temporary. Return ownership or accept a caller-owned buffer.

## Verification

- Compile examples using both borrowed and owned caller values and check that the intended ownership transfers remain explicit.

- Compare allocations on borrowed and transforming paths with realistic inputs and verify equal results.
