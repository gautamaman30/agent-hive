---
name: test-double-fidelity
description: "Use when tests depend on a fast replacement for a stateful external dependency."
---

# Test double fidelity

## Procedure

### When to use

Use when tests depend on a fast replacement for a stateful external dependency.

### Steps

1. List the dependency semantics callers rely on, including uniqueness, ordering, and error conditions.

2. Build the smallest fake implementing those semantics and expose controllable failures where tests need them.

3. Run shared behavioral examples against the fake and a representative real dependency.

### Common pitfalls

- A permissive fake can accept requests production rejects. Enforce the same boundary validation.

- Over-specified mocks can reject a valid call sequence. Assert interactions only where order or count is observable.

## Verification

- Exercise duplicate creation and read-after-delete on both implementations and compare results.

- Introduce one unsupported input and confirm both return the promised category of failure.
