---
name: token-budgeting
description: "Use when instructions, history, evidence, and a requested answer compete for one model context window."
---

# Token budgeting

## Procedure

### When to use

Use when instructions, history, evidence, and a requested answer compete for one model context window.

### Steps

1. Reserve output capacity first and allocate input space among instructions, evidence, and history by priority.

2. Count serialized messages and tool schemas with the target tokenizer and include framing overhead.

3. Keep required policy and current task state, then trim or summarize lower-priority history at message boundaries.

### Common pitfalls

- A character estimate misses tokenizer and schema costs. Measure the assembled request before dispatch.

- Dropping a tool response alone can leave an invalid message sequence. Keep calls and corresponding results together.

## Verification

- Measure actual token counts at maximum input and confirm required instructions survive truncation.

- Build a request with the largest schema and longest allowed evidence and check both admission and available output space.
