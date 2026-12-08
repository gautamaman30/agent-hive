---
name: attention-cost
description: "Use for tasks involving attention, transformer, sequence length."
---

# Attention cost

## Procedure

Model memory and compute separately for prefill and decode. Validate mask and padding conventions across batching.

## Verification

Compare padded and unpadded outputs and sweep sequence length against peak memory.
