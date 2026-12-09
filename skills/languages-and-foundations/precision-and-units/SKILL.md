---
name: precision-and-units
description: "Use when converting measurements, money, or durations across representations."
---

# Precision and units

## Procedure

### When to use

Use when converting measurements, money, or durations across representations.

### Steps

1. Represent quantities with explicit units, precision, rounding policy, and overflow bounds across conversions.

2. Choose one internal unit and document conversion factors and the rounding boundary.

3. Use checked arithmetic or a sufficiently wide intermediate for multiplication before division.

### Common pitfalls

- Rounding each intermediate value can accumulate bias. Round at the contractually defined boundary.

- Unlabeled numeric values invite double conversion. Pass a unit-bearing type or an explicit unit field.

## Verification

- Exercise halfway rounding, mixed units, negative quantities, and maximum values.

- Compare conversions against exact rational examples and check overflow is reported before wraparound.
