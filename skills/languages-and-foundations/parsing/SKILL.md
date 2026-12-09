---
name: parsing
description: "Use when translating structured text into syntax trees or reporting syntax errors."
---

# Parsing

## Procedure

### When to use

Use when translating structured text into syntax trees or reporting syntax errors.

### Steps

1. Define grammar, precedence, and associativity independently of error recovery. Track source positions through tokenization.

2. Specify tokens and binding powers, then decide where recovery can synchronize after invalid input.

3. Build nodes with source spans and require a valid parse to consume the expected terminator.

### Common pitfalls

- A recovery branch that consumes nothing can loop forever. Advance or unwind to a synchronizing delimiter.

- Treating unary minus as part of every numeric token can alter expression binding. Model it in the grammar.

## Verification

- Exercise nested input, malformed tokens, precedence ties, and diagnostic locations.

- Inspect the tree for a chained operator and verify a later valid statement survives an earlier malformed one.
