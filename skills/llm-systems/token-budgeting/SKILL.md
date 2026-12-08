---
name: token-budgeting
description: "Use for tasks involving token budget, context window, prompt length."
---

# Token budgeting

## Procedure

Reserve output capacity first and allocate input space among instructions, evidence, and history by priority.

## Verification

Measure actual token counts at maximum input and confirm required instructions survive truncation.
