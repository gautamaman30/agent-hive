---
name: solid-design-review
description: "Use when reviewing object-oriented responsibilities and dependencies against concrete changes or caller needs."
---

# SOLID design review

## Procedure

### When to use

Use when reviewing object-oriented responsibilities and dependencies against concrete changes or caller needs.

### Steps

1. Identify distinct reasons to change for single responsibility and find existing extension seams for open-closed behavior. Choose one likely change to trace before introducing an abstraction.

2. Compare subclass guarantees with the base contract for Liskov substitution and inspect which interface methods each consumer actually uses for interface segregation.

3. Trace dependencies from high-level policy to infrastructure. For dependency inversion, put the contract beside its policy consumer and wire the adapter at the composition boundary.

### Common pitfalls

- A class count or method length cannot establish good design. Use caller contracts and change examples to justify each split.

- An interface for every concrete type adds maintenance without removing dependency coupling. Introduce a seam when it isolates an actual policy or capability.

## Verification

- Trace the likely change and compare which modules need edits before and after the proposed design.

- Run shared behavior examples on alternate implementations, then verify the core policy can run without its infrastructure.
